/*
  E1375 (ORDEM-DUET-2200/2202/2205) — o plano gestor estacionado atrás de uma flag, e a linha das carteiras como sensor de procura.
  Flag NEXT_PUBLIC_PLANO_GESTOR_PUBLICO, desligada por omissão (só "1" liga; o padrão de NEXT_PUBLIC_PRECOS_VISIVEL).
    • Desligada: o formulário das carteiras some da página de preços; o endereço do plano gestor (/plano-gestor) leva a
      /para-proprietarios (nunca 404) e não entra no sitemap; a rota do formulário (/api/plano-gestor) recusa o envio e não
      manda e-mail nenhum.
    • Ligada (numa prévia): tudo como hoje — o formulário volta, a rota envia, o endereço leva à seção das carteiras.
    • Sensor (2202): o "fale com a Viva" das carteiras é o chamado do canal geral com a categoria "carteira"; a contagem é a dos
      chamados dessa categoria, e o que fica registado é só o contacto (o da conta, ou nome/e-mail/telefone do visitante).
  Nada se apaga: config/planos.ts e a lógica interna ficam.
  Roda: node --test src/lib/cobranca/e1375-plano-gestor-flag.test.ts
*/
import { register } from "node:module";
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

register("./e1375-harness/loader.mjs", import.meta.url);
const { POST } = await import("../../app/api/plano-gestor/route.ts");
const { chavePlanoGestor, planoGestorPublico, destinoPlanoGestor, CATEGORIA_CARTEIRA, HREF_FALE_CARTEIRAS, MENSAGEM_CARTEIRA, categoriaDaUrl } = await import(
  "../../config/plano-gestor-publico.ts"
);
const { CATEGORIAS, categoria, classificar } = await import("../atendimento/classificar.ts");
const { triagem } = await import("../atendimento/filas.ts");
const { CARTEIRAS_MINIMO_IMOVEIS, TEXTO_CARTEIRAS } = await import("../../config/planos.ts");

const FLAG = "NEXT_PUBLIC_PLANO_GESTOR_PUBLICO";
async function comFlag<T>(valor: string | undefined, f: () => T | Promise<T>): Promise<T> {
  const antes = process.env[FLAG];
  if (valor === undefined) delete process.env[FLAG];
  else process.env[FLAG] = valor;
  try {
    return await f();
  } finally {
    if (antes === undefined) delete process.env[FLAG];
    else process.env[FLAG] = antes;
  }
}
const g = globalThis as unknown as { __e1375Envios: unknown[] };
const ler = (rel: string) => readFileSync(new URL(`../../../${rel}`, import.meta.url), "utf8");
const pedido = (corpo: unknown) => new Request("http://x/api/plano-gestor", { method: "POST", body: JSON.stringify(corpo) });
const LEAD = { nome: "Ana Gestora", email: "ana@exemplo.com", telefone: "(34) 99999-0000", imoveis: 25 };

test("F1 — a chave: desligada sem a variável e com qualquer valor que não seja '1'", async () => {
  for (const v of [undefined, "", "0", "true", "sim", " 1"]) assert.equal(chavePlanoGestor(v), false, String(v));
  assert.equal(chavePlanoGestor("1"), true);
  assert.equal(await comFlag(undefined, () => planoGestorPublico()), false, "produção (sem a variável): desligada");
  assert.equal(await comFlag("1", () => planoGestorPublico()), true, "prévia com a variável: ligada");
});

test("F2 — a rota do formulário: desligada recusa o envio (nenhum e-mail); ligada envia como hoje", async () => {
  g.__e1375Envios = [];
  const r = (await comFlag(undefined, () => POST(pedido(LEAD)))) as unknown as { corpo: { error?: string; ok?: boolean }; status: number };
  assert.equal(r.status, 404, "recusa");
  assert.ok(r.corpo.error && !r.corpo.ok, "com o motivo, sem ok");
  assert.match(r.corpo.error!, /fale-com-a-viva/, "aponta o canal geral");
  assert.equal(g.__e1375Envios.length, 0, "nenhum e-mail sai com a flag desligada");
  // Recusa antes de tudo: nem a validação corre (um corpo inválido também é 404, não 400).
  const vazio = (await comFlag(undefined, () => POST(pedido({})))) as unknown as { status: number };
  assert.equal(vazio.status, 404);

  const l = (await comFlag("1", () => POST(pedido(LEAD)))) as unknown as { corpo: { ok?: boolean }; status: number };
  assert.equal(l.status, 200);
  assert.equal(l.corpo.ok, true);
  assert.equal(g.__e1375Envios.length, 1, "ligada: o e-mail ao admin sai como hoje");
  const invalido = (await comFlag("1", () => POST(pedido({})))) as unknown as { status: number };
  assert.equal(invalido.status, 400, "ligada: a validação de hoje");
});

test("F3 — o endereço do plano gestor nunca dá 404: desligada leva a /para-proprietarios", () => {
  for (const precos of [false, true]) assert.equal(destinoPlanoGestor({ gestor: false, precos }), "/para-proprietarios", `preços ${precos}`);
  assert.equal(destinoPlanoGestor({ gestor: true, precos: true }), "/precos#carteiras", "ligada, com a página de preços: a seção das carteiras");
  assert.equal(destinoPlanoGestor({ gestor: true, precos: false }), "/para-proprietarios", "ligada, preços suspensos: nunca a home nem 404");
  const cfg = ler("next.config.ts");
  assert.match(cfg, /source: "\/plano-gestor", destination: destinoPlanoGestor\(\{ gestor: planoGestor, precos: precosVisivel \}\), permanent: false/);
  assert.match(cfg, /source: "\/plano-gestor\/:path\*", destination: destinoPlanoGestor\(\{ gestor: planoGestor, precos: precosVisivel \}\), permanent: false/);
  assert.match(cfg, /const planoGestor = chavePlanoGestor\(process\.env\.NEXT_PUBLIC_PLANO_GESTOR_PUBLICO\)/);
});

test("F4 — fora do sitemap", () => {
  const s = ler("src/app/sitemap.ts");
  assert.doesNotMatch(s, /plano-gestor/);
});

test("F5 — página de preços: o formulário das carteiras só com a flag ligada; a linha das carteiras e a escada ficam", () => {
  const p = ler("src/app/(public)/precos/page.tsx");
  assert.match(p, /\{planoGestorPublico\(\) && <PlanoGestorForm \/>\}/);
  assert.doesNotMatch(p.replace(/\{planoGestorPublico\(\) && <PlanoGestorForm \/>\}/, ""), /<PlanoGestorForm/, "nenhuma outra porta para o formulário");
  assert.match(p, /data-testid="carteiras-secao"/);
});

test("F6 — sensor: o chamado 'carteira' do canal geral (só por link), com a mensagem pronta e o contacto", () => {
  const c = categoria(CATEGORIA_CARTEIRA);
  assert.ok(c, "a categoria existe");
  assert.equal(c!.soPorLink, true, "não aparece na lista para todos: só quem chega pelo link das carteiras");
  assert.equal(c!.interna, undefined);
  assert.equal(CATEGORIAS.filter((x) => x.key === CATEGORIA_CARTEIRA).length, 1);
  assert.deepEqual(classificar(CATEGORIA_CARTEIRA, MENSAGEM_CARTEIRA), { tipo: "suporte", prioridade: "p3", emergencia: null });
  assert.equal(triagem(CATEGORIA_CARTEIRA, MENSAGEM_CARTEIRA), CATEGORIA_CARTEIRA, "a triagem não a troca: a contagem fica certa");
  assert.match(MENSAGEM_CARTEIRA, new RegExp(String(CARTEIRAS_MINIMO_IMOVEIS)), "a mensagem pronta diz o tamanho da carteira");
  assert.equal(HREF_FALE_CARTEIRAS, "/ajuda/fale-com-a-viva?categoria=carteira");
  assert.equal(categoriaDaUrl("carteira"), CATEGORIA_CARTEIRA);
  for (const v of [null, "", "duvida", "seguranca", "CARTEIRA", "carteira "]) assert.equal(categoriaDaUrl(v), null, String(v));
  assert.ok(TEXTO_CARTEIRAS.length > 0, "config/planos.ts fica");
});

test("F7 — sensor ligado ao formulário real do chamado: o link abre o chamado novo com a categoria e a mensagem prontas", () => {
  const f = ler("src/components/ajuda/central-ajuda.tsx");
  assert.match(f, /const doLink = categoriaDaUrl\(p\.get\("categoria"\)\);/);
  assert.match(f, /if \(doLink\) \{\s*setCategoriaDoLink\(doLink\);\s*setAba\("novo"\);/);
  assert.match(f, /\(!c\.soPorLink \|\| c\.key === categoriaDoLink\)/);
  assert.match(f, /categoriaDoLink === CATEGORIA_CARTEIRA \? MENSAGEM_CARTEIRA/);
});
