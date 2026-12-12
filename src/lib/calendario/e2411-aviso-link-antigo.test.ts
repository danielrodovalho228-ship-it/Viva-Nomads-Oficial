/*
  E2411 — achado da ronda das 22h: ao gerar outro link do calendário, falta o aviso de que o link antigo deixa de
  funcionar. O cartão só o dizia ANTES de confirmar; depois de gerar, a mensagem ("Link novo gerado. Cole-o de novo…")
  calava que o antigo já parou. Os dois textos moram num módulo puro (outro-link.ts) e a prova é varrida:
    AL1  a mensagem do link novo diz que o antigo deixou de funcionar, e o que fazer;
    AL2  a recusa e a falha não dizem que o antigo parou (nada mudou), e mostram o motivo do servidor quando há;
    AL3  o aviso antes de confirmar continua a dizer que o antigo deixa de funcionar;
    AL4  varredura: TODO o ficheiro de src que regenera o link (chama gerarOutroLinkCalendario ou a função
         calendario_novo_link) e que é tela mostra o aviso antes e a mensagem depois, pelo módulo — nenhum texto solto;
    AL5  a regeneração só existe por um caminho no servidor (gerarOutroLinkCalendario), e essa ação é a única que chama
         calendario_novo_link: um sítio novo de regenerar entra na varredura.
  Roda: node --test src/lib/calendario/e2411-aviso-link-antigo.test.ts
*/
import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { AVISO_ANTES_DE_GERAR, mensagemDoOutroLink } from "./outro-link.ts";

const ANTIGO_PAROU = /O link antigo deixou de funcionar/;

function ficheiros(dir: string): string[] {
  const out: string[] = [];
  for (const n of readdirSync(dir)) {
    const p = join(dir, n);
    if (statSync(p).isDirectory()) out.push(...ficheiros(p));
    else if (/\.(ts|tsx)$/.test(n) && !/\.test\.tsx?$/.test(n)) out.push(p);
  }
  return out;
}
const TODOS = ficheiros("src").map((p) => ({ p, c: readFileSync(p, "utf8") }));

test("AL1 o link novo: a mensagem diz que o antigo deixou de funcionar e o que fazer", () => {
  const m = mensagemDoOutroLink({ ok: true, url: "https://x/api/calendario/a/b.ics" });
  assert.match(m, ANTIGO_PAROU);
  assert.match(m, /cole o novo no Airbnb, no Booking ou no Vrbo/);
  assert.equal(m, "Link novo gerado. O link antigo deixou de funcionar: cole o novo no Airbnb, no Booking ou no Vrbo.");
});

test("AL2 recusa ou falha: nada mudou, logo não diz que o antigo parou", () => {
  assert.equal(mensagemDoOutroLink({ ok: false, error: "Só o dono do imóvel gera outro link do calendário." }), "Só o dono do imóvel gera outro link do calendário.");
  assert.equal(mensagemDoOutroLink({ ok: false }), "Não foi possível gerar outro link agora.");
  assert.equal(mensagemDoOutroLink(null), "Não foi possível gerar outro link agora.");
  assert.equal(mensagemDoOutroLink({ ok: true }), "Não foi possível gerar outro link agora.", "sem o link novo, não se diz que foi gerado");
  for (const m of [mensagemDoOutroLink({ ok: false }), mensagemDoOutroLink(null), mensagemDoOutroLink({ ok: true })]) assert.doesNotMatch(m, ANTIGO_PAROU);
});

test("AL3 antes de confirmar: o aviso de que o antigo deixa de funcionar", () => {
  assert.match(AVISO_ANTES_DE_GERAR, /O link antigo deixa de funcionar/);
});

test("AL4 varredura: toda a tela que regenera o link avisa antes e depois, pelo módulo", () => {
  const telas = TODOS.filter((f) => f.p.endsWith(".tsx") && /gerarOutroLinkCalendario|calendario_novo_link/.test(f.c));
  assert.ok(telas.length >= 1, "há pelo menos uma tela que regenera o link");
  for (const { p, c } of telas) {
    assert.match(c, /\{AVISO_ANTES_DE_GERAR\}/, `${p}: o aviso antes de confirmar`);
    assert.match(c, /setAvisoNovo\(mensagemDoOutroLink\(r\)\)/, `${p}: a mensagem depois de gerar, pelo módulo`);
    assert.match(c, /setAvisoNovo\(mensagemDoOutroLink\(null\)\)/, `${p}: a falha de rede, pelo módulo`);
    assert.doesNotMatch(c, /Link novo gerado|O link antigo deixa de funcionar|Não foi possível gerar outro link/, `${p}: nenhum texto solto`);
  }
});

test("AL5 um só caminho de regenerar no servidor: a ação gerarOutroLinkCalendario", () => {
  const chamam = TODOS.filter((f) => /rpc\(\s*["']calendario_novo_link["']/.test(f.c)).map((f) => f.p);
  assert.deepEqual(chamam, ["src/lib/data/blocks-actions.ts"]);
  const usam = TODOS.filter((f) => /gerarOutroLinkCalendario\(/.test(f.c) && !f.p.endsWith("blocks-actions.ts")).map((f) => f.p);
  assert.ok(usam.every((p) => p.endsWith(".tsx")), `só telas chamam a ação: ${usam.join(", ")}`);
});
