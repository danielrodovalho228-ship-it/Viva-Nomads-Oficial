/*
  E1261 PR 2 — as telas da resposta do morador e da retirada do dono (ESPEC-E1261 v18, 4.2, 4.3, 10.1, 10.3 e 10.8;
  PRONTIDAO-E1261-PR2-v6, 3.7 e 5.3). As escolhas da tela são PURAS (o que o morador vê; o que o dono pode retirar; a
  confirmação do último item, I32); os componentes usam os textos do coordenador e as ações do ficheiro próprio; a leitura
  vive no servidor, com a chave dentro; as duas páginas passam-na aos cartões.
  Roda: node --test src/lib/caucao/e1261-resposta-telas.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";

const R = (await import("./resposta.ts")) as unknown as Record<string, unknown>;
const ler = (p: string) => (existsSync(p) ? readFileSync(p, "utf8") : "");
type Item = { id: string; valor: number; tipo: string; comodo: string; status: string; retiradoEm: string | null };
type View = { papel: "dono" | "morador"; caucao: number; janelaAberta: boolean; respondido: boolean; devolvida: boolean; itens: Item[] };
const it = (id: string, status = "proposto", valor = 300): Item => ({ id, valor, tipo: "Dano", comodo: "Sala", status, retiradoEm: status === "retirado" ? "2026-11-12T15:00:00.000Z" : null });
const v = (x: Partial<View> = {}): View => ({ papel: "morador", caucao: 3200, janelaAberta: true, respondido: false, devolvida: false, itens: [it("d1"), it("d2")], ...x });

test("o que o morador vê: o formulário com a janela aberta; as respostas depois do envio; o prazo encerrado sem envio; a liberação com todos retirados", () => {
  const f = R.oQueOMoradorVe as (v: View) => string;
  assert.equal(typeof f, "function", "oQueOMoradorVe existe");
  assert.equal(f(v()), "responder");
  assert.equal(f(v({ respondido: true })), "respondido");
  assert.equal(f(v({ janelaAberta: false })), "prazo_encerrado");
  assert.equal(f(v({ itens: [it("d1", "retirado"), it("d2", "retirado")] })), "liberado_por_retirada");
  assert.equal(f(v({ itens: [] })), "nada");
  assert.equal(f(v({ devolvida: true })), "respondido", "com a caução devolvida, só a leitura");
});

test("I33 e I32. o dono retira o que não foi retirado, até a caução ficar devolvida; a confirmação do último item é a do ponto 3", () => {
  const pode = R.podeRetirar as (v: View, i: Item) => boolean;
  const conf = R.confirmacaoDaRetirada as (v: View, i: Item) => string;
  const dono = v({ papel: "dono" });
  assert.equal(pode(dono, it("d1")), true);
  assert.equal(pode(dono, it("d1", "aceito")), true, "I29: o aceito também");
  assert.equal(pode(dono, it("d1", "retirado")), false, "o já retirado");
  assert.equal(pode(v({ papel: "dono", devolvida: true }), it("d1")), false, "com a caução devolvida");
  assert.equal(pode(v(), it("d1")), false, "o morador não retira");
  assert.equal(conf(dono, it("d1")), (R.textoConfirmarRetirada as (p: unknown) => string)({ valor: 300, tipo: "Dano", comodo: "Sala" }));
  const ultimo = v({ papel: "dono", itens: [it("d1", "retirado"), it("d2")] });
  assert.equal(conf(ultimo, it("d2")), (R.textoConfirmarUltimaRetirada as (p: unknown) => string)({ caucao: 3200 }));
});

test("a resposta do morador: os textos do coordenador, a linha da fronteira acima dos botões, o botão só com todos marcados, e a ação própria", () => {
  const c = ler("src/components/caucao/descontos-morador.tsx");
  assert.ok(c, "o componente existe");
  for (const n of ["LINHA_DA_FRONTEIRA", "BOTOES_DA_RESPOSTA", "ROTULO_DO_MOTIVO", "MSG_MOTIVO_DA_CONTESTACAO", "textoBotaoEnviarRespostas", "linhaRetiradoEm", "MOTIVO_DESCONTOS_RETIRADOS", "oQueOMoradorVe"]) assert.ok(c.includes(n), n);
  assert.match(c, /responderDescontosDaCaucao/);
  assert.ok(c.indexOf("{LINHA_DA_FRONTEIRA}") > 0 && c.indexOf("{LINHA_DA_FRONTEIRA}") < c.indexOf("{BOTOES_DA_RESPOSTA[0]}\n"), "a linha fica acima dos botões");
  assert.match(c, /disabled=\{[^}]*!todosMarcados/, "I22: o botão só abre com todos marcados");
  assert.match(c, /PROPOSTA DE TEXTO[^\n]*\n[^\n]*ROTULO_VER_COMPROVANTE/, "o rótulo sem texto do coordenador fica marcado");
  for (const id of ["descontos-morador", "desconto-aceito", "desconto-contesto", "descontos-enviar", "descontos-fronteira"]) assert.ok(c.includes(`"${id}"`), id);
});

test("a retirada do dono: o botão em cada item, a confirmação com Retirar e Manter, o item riscado com a linha da data, e a ação própria", () => {
  const c = ler("src/components/caucao/descontos-dono.tsx");
  assert.ok(c, "o componente existe");
  for (const n of ["ROTULO_RETIRAR", "BOTOES_DA_RETIRADA", "confirmacaoDaRetirada", "podeRetirar", "linhaRetiradoEm", "MOTIVO_DESCONTOS_RETIRADOS"]) assert.ok(c.includes(n), n);
  assert.match(c, /retirarDescontoDaCaucao/);
  assert.match(c, /line-through/, "o valor riscado");
  for (const id of ["descontos-dono", "desconto-retirar", "desconto-retirar-confirmar", "desconto-manter", "desconto-retirado"]) assert.ok(c.includes(`"${id}"`), id);
});

test("a leitura no servidor, com a chave dentro, para as duas partes; as duas páginas passam-na aos cartões", () => {
  const d = ler("src/lib/data/descontos-dados.ts");
  assert.ok(d, "a leitura existe");
  assert.match(d, /import "server-only"/);
  assert.match(d, /CAUCAO_PRAZOS_ATIVA/);
  assert.match(d, /diaDoCorte\(\)/);
  assert.match(d, /linkDoComprovante/);
  assert.match(d, /linkProtegidoDe/);
  const loc = ler("src/app/(dashboard)/dashboard/locacoes/page.tsx");
  assert.match(loc, /descontosDosContratos\([^;]*"morador"\)/);
  assert.match(ler("src/app/(dashboard)/dashboard/locacoes/locacoes-client.tsx"), /<RespostaDosDescontos /);
  const con = ler("src/app/(dashboard)/dashboard/contratos/page.tsx");
  assert.match(con, /descontosDosContratos\([^)]*"dono"\)/);
  assert.match(ler("src/app/(dashboard)/dashboard/contratos/contratos-client.tsx"), /<DescontosDoDono /);
});

test("lote 34 (dúvida 3): as duas telas mostram a resposta já dada pela frase de quem lê, e não pelo rótulo do botão", () => {
  for (const [arq, papel] of [["src/components/caucao/descontos-morador.tsx", "morador"], ["src/components/caucao/descontos-dono.tsx", "dono"]] as const) {
    const c = ler(arq);
    assert.match(c, new RegExp(`textoRespostaDada\\(\\{ papel: "${papel}"`), `${arq}: a frase de quem lê`);
    assert.doesNotMatch(c, /=== "aceito" \? BOTOES_DA_RESPOSTA\[0\] : BOTOES_DA_RESPOSTA\[1\]/, `${arq}: sem o rótulo do botão como resposta`);
    assert.ok(c.includes('"desconto-resposta"'), `${arq}: o testid da resposta`);
  }
});
