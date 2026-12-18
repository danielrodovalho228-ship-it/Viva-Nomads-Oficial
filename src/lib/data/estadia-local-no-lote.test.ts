/*
  §29, fatia 4 (camada de dados da Estadia): o local do imóvel deixa de ser um degrau à parte na página.
  Antes, a página da Estadia esperava o carregarEstadia inteiro e só então lia o local (mapa, proximidades, endereço):
  mais uma ida e volta ao banco em série. Agora a página pede o local ao carregarEstadia, que o lê no mesmo lote das
  leituras da tela — depois de conferir que quem pede é parte do contrato, como antes. As outras 9 telas que usam
  carregarEstadia não pedem o local e não leem nada a mais.
  Roda: node --test src/lib/data/estadia-local-no-lote.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

const RAIZ = new URL("../../../", import.meta.url).pathname;
const ler = (rel: string) => readFileSync(join(RAIZ, rel), "utf8");
const src = ler("src/lib/data/estadia.ts");
const inicio = src.indexOf("export async function carregarEstadia");
const fn = src.slice(inicio, src.indexOf("\nexport ", inicio + 1));
const PAGINA = "src/app/(dashboard)/dashboard/estadia/[contratoId]/page.tsx";
const pagina = ler(PAGINA);

function arrayDe(texto: string, marca: string): string {
  const i = texto.indexOf(marca);
  assert.ok(i >= 0, `tem ${marca}`);
  let prof = 0;
  for (let j = i + marca.length - 1; j < texto.length; j++) {
    const ch = texto[j];
    if (ch === "[" || ch === "(" || ch === "{") prof++;
    else if (ch === "]" || ch === ")" || ch === "}") {
      prof--;
      if (prof === 0) return texto.slice(i, j + 1);
    }
  }
  throw new Error("sem fecho");
}

test("carregarEstadia lê o local só a pedido, no lote, e com a mesma regra das duas assinaturas da vista", () => {
  assert.match(fn, /export async function carregarEstadia\(contratoId: string, agora: Date = new Date\(\), opcoes: \{ local\?: boolean \} = \{\}\)/);
  const lote = arrayDe(fn, "await Promise.all([");
  assert.match(lote, /opcoes\.local \? localDoImovel\(c\.property_id, !!c\.assinado_proprietario_em && !!c\.assinado_inquilino_em\) : Promise\.resolve\(undefined\)/);
  assert.equal(fn.match(/localDoImovel\(/g)?.length, 1, "uma só leitura do local");
  // A vista devolve o local, com a mesma regra das duas assinaturas.
  assert.match(fn, /assinadoPorAmbos: !!c\.assinado_proprietario_em && !!c\.assinado_inquilino_em,/);
  assert.match(fn, /\n    local,\n/);
});

test("o local só se lê depois de conferir que quem pede é parte do contrato", () => {
  const naoEParte = fn.indexOf('if ("erro" in ctx) return null;');
  assert.ok(naoEParte > 0 && naoEParte < fn.indexOf("localDoImovel("));
});

test("a página pede o local ao carregarEstadia e não o lê à parte", () => {
  assert.match(pagina, /await carregarEstadia\(contratoId, new Date\(\), \{ local: true \}\)/);
  assert.doesNotMatch(pagina, /localDaEstadia\(/);
  assert.match(pagina, /<LocalEstadia local=\{local\}/);
  assert.match(pagina, /const local = e\.local \?\? null;/);
});

test("só a página da Estadia pede o local: as outras telas do carregarEstadia não leem nada a mais", () => {
  const achados: string[] = [];
  const andar = (dir: string) => {
    for (const nome of readdirSync(join(RAIZ, dir))) {
      const rel = join(dir, nome);
      if (statSync(join(RAIZ, rel)).isDirectory()) andar(rel);
      else if (/\.(ts|tsx)$/.test(nome) && !/\.test\.ts$/.test(nome) && /carregarEstadia\([^;]*\{ local: true \}/.test(ler(rel))) achados.push(rel);
    }
  };
  andar("src");
  assert.deepEqual(achados, [PAGINA]);
});
