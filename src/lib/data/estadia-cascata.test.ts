/*
  §29, fatia 3 (camada de dados da Estadia): depois do contrato, a página da Estadia lê tudo num degrau só.
  Antes eram três degraus em série depois do contrato: a janela das conferências (periodoComPrazos), as 9 leituras da
  tela, e a foto do morador sozinha. Cada degrau é uma ida e volta ao banco. Agora a janela e a foto correm no mesmo
  Promise.all das 9 leituras. Nada muda no que se lê nem em como uma falha se mostra:
  - a janela continua a mesma função (que congela o prazo, se for a primeira leitura depois da âncora);
  - a foto continua `getAvatarPath(c.tenant_id).catch(() => null)` (achado 98: a foto que falha não derruba a tela).
  Roda: node --test src/lib/data/estadia-cascata.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const src = readFileSync(new URL("./estadia.ts", import.meta.url), "utf8");
const inicio = src.indexOf("export async function carregarEstadia");
const fn = src.slice(inicio, src.indexOf("\nexport ", inicio + 1));

/** O array do primeiro `await Promise.all([` de carregarEstadia, até ao `]);` que o fecha. */
function arrayDoLote(): string {
  const i = fn.indexOf("await Promise.all([");
  assert.ok(i > 0, "carregarEstadia tem um Promise.all");
  let prof = 0;
  for (let j = i + "await Promise.all(".length; j < fn.length; j++) {
    const ch = fn[j];
    if (ch === "[" || ch === "(" || ch === "{") prof++;
    else if (ch === "]" || ch === ")" || ch === "}") {
      prof--;
      if (prof === 0) return fn.slice(i, j + 1);
    }
  }
  throw new Error("Promise.all sem fecho");
}

test("entre o contrato e o lote não há outro degrau: nenhum await antes do Promise.all", () => {
  const depoisDoCtx = fn.indexOf("const { admin, c, papel, userId } = ctx;");
  const lote = fn.indexOf("await Promise.all([");
  assert.ok(depoisDoCtx > 0 && lote > depoisDoCtx);
  assert.doesNotMatch(fn.slice(depoisDoCtx, lote), /\bawait\b/);
});

test("a janela das conferências corre no lote (a mesma função, com o mesmo contrato e papel)", () => {
  const lote = arrayDoLote();
  assert.match(lote, /\bperiodoComPrazos\(admin, c, papel\)/);
  assert.equal(fn.match(/periodoComPrazos\(/g)?.length, 1, "uma só chamada, a do lote");
  assert.match(fn, /const \[periodo, /, "o período sai do lote");
});

test("a foto do morador corre no lote, e a falha dela continua a dar 'sem foto' (achado 98)", () => {
  const lote = arrayDoLote();
  assert.match(lote, /getAvatarPath\(c\.tenant_id\)\.catch\(\(\) => null\)/);
  assert.equal(fn.match(/getAvatarPath\(/g)?.length, 1, "uma só leitura da foto, a do lote");
  // Depois do lote, a foto só é assinada (Storage), sem nova leitura ao banco.
  const depois = fn.slice(fn.indexOf(lote) + lote.length);
  assert.doesNotMatch(depois, /await getAvatarPath|await admin\.from\(|await periodoComPrazos/);
  assert.match(depois, /signAvatarPath\(caminhoFotoMorador, c\.tenant_id\)/);
});

test("a falha de uma leitura secundária continua a lançar antes de qualquer uso (achado 44)", () => {
  assert.match(fn, /if \(\[lConf, lOcup, lNota, lAdit, lEnc, lDocs, lPerfil\]\.some\(\(r\) => r\.error\)\) throw new Error\(MSG_ESTADIA_NAO_CARREGOU\);/);
});
