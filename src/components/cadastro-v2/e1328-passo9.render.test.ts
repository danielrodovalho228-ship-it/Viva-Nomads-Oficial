/*
  E1328 (Cadastro v2, etapa D, Passo 9) — prova de RENDERIZAÇÃO da DisponibilidadeVista, a peça que o protótipo e o
  assistente real partilham (os .tsx reais; só as bordas são dublês, render-harness/loader.mjs).
  Prende o que sai na tela: as duas escolhas ("Já está livre" e "Escolher a data") sem nada escolhido de início (W-3);
  o calendário em linha só com "Escolher a data"; o erro junto do calendário; o que trava o "Continuar" junto do bloco
  (W-1), antes da linha da estadia; a linha da estadia com o prazo do anúncio. E o clique: cada controlo chama o seu handler.
  Roda: node --test src/components/cadastro-v2/e1328-passo9.render.test.ts
*/
import assert from "node:assert/strict";
import { register } from "node:module";
import { test } from "node:test";
import { createElement as h, type ReactElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";

register("./render-harness/loader.mjs", import.meta.url);

const { DisponibilidadeVista } = await import("./etapa-disponibilidade.tsx");
const { DISPONIBILIDADE } = await import("../../lib/prototipos/cadastro/textos.ts");

const nada = () => {};
const base = { modo: null, data: "", erro: null, estadia: "Estadia de 30 a 180 dias", aoLivre: nada, aoEscolherData: nada, aoData: nada } as const;
const marcado = (html: string, testid: string) => new RegExp(`data-testid="${testid}"><input type="radio"[^>]* checked=""`).test(html);

/** Percorre a árvore devolvida pelo componente (sem renderizar), para achar os handlers. */
function achar(no: ReactNode, pred: (e: ReactElement<Record<string, unknown>>) => boolean): ReactElement<Record<string, unknown>>[] {
  if (!no || typeof no !== "object") return [];
  if (Array.isArray(no)) return no.flatMap((x) => achar(x, pred));
  const e = no as ReactElement<Record<string, unknown>>;
  return [...(pred(e) ? [e] : []), ...achar(e.props?.children as ReactNode, pred)];
}

test("a linha da estadia diz o prazo do anúncio; com 30 e 180, é a frase aprovada", () => {
  assert.equal(DISPONIBILIDADE.estadia(30, 180), "Estadia de 30 a 180 dias");
  assert.equal(DISPONIBILIDADE.estadia(60, 90), "Estadia de 60 a 90 dias");
});

test("vazio (W-3): as duas escolhas, nenhuma marcada, sem calendário; a linha da estadia no fim", () => {
  const html = renderToStaticMarkup(h(DisponibilidadeVista, base));
  assert.match(html, /<fieldset class="grid gap-2"><legend class="sr-only">Disponibilidade<\/legend>/);
  assert.match(html, /data-testid="v2-ja-livre"><input type="radio"[^>]* name="disponivel" value="livre"\/>Já está livre<\/label>/);
  assert.match(html, /data-testid="v2-escolher-data"><input type="radio"[^>]* name="disponivel" value="data"\/>Escolher a data<\/label>/);
  assert.ok(!marcado(html, "v2-ja-livre") && !marcado(html, "v2-escolher-data"), "nada escolhido de início");
  assert.doesNotMatch(html, /Calendário/);
  assert.match(html, /<p class="mt-6 text-sm text-muted" data-testid="v2-estadia">Estadia de 30 a 180 dias<\/p><\/div>$/);
});

test("'Já está livre' escolhido: marcado e com o contorno; sem calendário", () => {
  const html = renderToStaticMarkup(h(DisponibilidadeVista, { ...base, modo: "livre" }));
  assert.ok(marcado(html, "v2-ja-livre"));
  assert.match(html, /border-forest outline outline-forest" data-testid="v2-ja-livre"/);
  assert.doesNotMatch(html, /Calendário/);
});

test("'Escolher a data': o calendário em linha, com a data e o primeiro dia possível; sem erro, borda neutra", () => {
  const html = renderToStaticMarkup(h(DisponibilidadeVista, { ...base, modo: "data", data: "2027-01-15", min: "2027-01-10" }));
  assert.ok(marcado(html, "v2-escolher-data"));
  assert.match(html, /<div class="mt-4 rounded-lg border bg-white p-4 border-line"><div role="dialog" aria-modal="false" aria-label="Calendário: Disponível a partir de" data-testid="v2-calendario"/);
  assert.match(html, /aria-selected="true"><button type="button" data-dia="2027-01-15"/);
  assert.match(html, /data-dia="2027-01-09"[^>]* disabled=""/, "o passado não se escolhe");
  assert.doesNotMatch(html, /data-erro/);
});

test("com erro: a borda vermelha, a mensagem junto do calendário e o grupo descrito por ela", () => {
  const html = renderToStaticMarkup(h(DisponibilidadeVista, { ...base, modo: "data", data: "2026-11-20", erro: "A data não pode ser no passado." }));
  assert.match(html, /<fieldset class="grid gap-2" aria-describedby="data-erro">/);
  assert.match(html, /border-red-700"><div role="dialog"/);
  assert.match(html, /id="data-erro"[^>]*>[^<]*A data não pode ser no passado\./);
});

test("W-1: o que trava o 'Continuar' fica junto do bloco, antes da linha da estadia", () => {
  const html = renderToStaticMarkup(h(DisponibilidadeVista, { ...base, modo: "data", junto: h("p", { "data-testid": "janela-curta" }, "Curta") }));
  const cal = html.indexOf('data-testid="v2-calendario"');
  const trava = html.indexOf('data-testid="janela-curta"');
  const estadia = html.indexOf('data-testid="v2-estadia"');
  assert.ok(cal > 0 && cal < trava && trava < estadia, "calendário → trava → estadia");
});

test("os cliques: cada escolha chama o seu handler; o calendário entrega o dia escolhido", () => {
  const chamadas: string[] = [];
  const arvore = DisponibilidadeVista({ ...base, modo: "data", aoLivre: () => chamadas.push("livre"), aoEscolherData: () => chamadas.push("data"), aoData: (iso: string) => chamadas.push(iso) });
  const linhas = achar(arvore, (e) => typeof e.props?.aoEscolher === "function" && e.props?.nome === "disponivel");
  assert.equal(linhas.length, 2);
  for (const l of linhas) (l.props.aoEscolher as () => void)();
  const cal = achar(arvore, (e) => e.props?.testid === "v2-calendario")[0];
  (cal.props.aoEscolher as (iso: string) => void)("2027-02-01");
  assert.deepEqual(chamadas, ["livre", "data", "2027-02-01"]);
});
