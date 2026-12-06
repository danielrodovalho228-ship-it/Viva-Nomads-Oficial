/*
  E1328 (Cadastro v2, etapa D, Passo 2) — prova de RENDERIZAÇÃO da vista das fotos, a peça que o protótipo e o assistente
  real partilham. Prende o desenho aprovado: "N de 8 mínimas" (verde a partir de 8), a grelha com a capa dobrada e o
  selo "Capa", os números, o botão tracejado "Adicionar fotos" (borda vermelha com erro), o erro e o par de exemplo.
  As ações de uma foto (capa, remover) só aparecem depois de a tocar: em repouso, a grelha é a aprovada.
  Roda: node --test src/components/cadastro-v2/e1328-passo2.render.test.ts
*/
import assert from "node:assert/strict";
import { register } from "node:module";
import { test } from "node:test";
import { createElement as h, type ReactElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";

register("./render-harness/loader.mjs", import.meta.url);

const { FotosVista } = await import("./etapa-fotos.tsx");

const nada = () => {};
const conta = (html: string, s: string) => html.split(s).length - 1;
const fotos = (n: number) => Array.from({ length: n }, (_, i) => ({ id: `f${i}`, url: `/f${i}.webp` }));
const base = { fotos: fotos(5), concluidasNoEnvio: 0, erro: null, selecionada: null, aoSelecionar: nada, aoAdicionar: nada };

function achar(no: ReactNode, pred: (e: ReactElement<Record<string, unknown>>) => boolean): ReactElement<Record<string, unknown>>[] {
  if (!no || typeof no !== "object") return [];
  if (Array.isArray(no)) return no.flatMap((x) => achar(x, pred));
  const e = no as ReactElement<Record<string, unknown>>;
  return [...(pred(e) ? [e] : []), ...achar(e.props?.children as ReactNode, pred)];
}

test("o contador do protótipo: 'N de 8 mínimas', verde só a partir de 8, com as concluídas no envio", () => {
  const meio = renderToStaticMarkup(h(FotosVista, base));
  assert.match(meio, /<p class="text-sm font-semibold text-ink" data-testid="v2-fotos-contador">5 de 8 mínimas<\/p>/);
  const enviando = renderToStaticMarkup(h(FotosVista, { ...base, concluidasNoEnvio: 3 }));
  assert.match(enviando, /<p class="text-sm font-semibold text-forest" data-testid="v2-fotos-contador">8 de 8 mínimas<\/p>/);
});

test("a grelha: a capa dobrada com o selo 'Capa', as outras numeradas, o botão tracejado no fim", () => {
  const html = renderToStaticMarkup(h(FotosVista, base));
  assert.match(html, /<ol class="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4"/);
  assert.equal(conta(html, "col-span-2 row-span-2 aspect-[4/3]"), 1);
  assert.match(html, /<span class="absolute left-2 top-2 rounded-full bg-white px-2 py-1 text-xs font-semibold text-ink">Capa<\/span>/);
  for (const n of [2, 3, 4, 5]) assert.match(html, new RegExp(`text-ink">${n}</span>`));
  assert.match(html, /<img src="\/f0\.webp" alt="Foto 1" class="h-full w-full object-cover"\/>/);
  assert.match(html, /border-dashed bg-white text-sm font-semibold text-ink active:bg-surface-3 border-ink" data-testid="v2-fotos-adicionar">/);
  assert.match(html, /Adicionar fotos<\/button>/);
  // Em repouso: nada de ações.
  assert.equal(conta(html, "v2-foto-acoes"), 0);
});

test("vazio: o botão ocupa o lugar da capa; com erro, borda vermelha e a frase do erro", () => {
  const vazio = renderToStaticMarkup(h(FotosVista, { ...base, fotos: [] }));
  assert.match(vazio, /<li class="aspect-\[4\/3\] col-span-2 row-span-2">/);
  const erro = renderToStaticMarkup(h(FotosVista, { ...base, erro: "1 foto não subiu: cada foto deve ter no máximo 8 MB." }));
  assert.match(erro, /border-red-700" data-testid="v2-fotos-adicionar"/);
  assert.match(erro, /id="fotos-erro"[^>]*>.*1 foto não subiu: cada foto deve ter no máximo 8 MB\./);
});

test("o par de exemplo do acervo: 'De dia e na horizontal', Evite e Assim", () => {
  const html = renderToStaticMarkup(h(FotosVista, base));
  assert.match(html, /<h2 id="dica-fotos" class="text-sm font-semibold text-ink">De dia e na horizontal<\/h2>/);
  assert.match(html, />Evite<\/figcaption>/);
  assert.match(html, />Assim<\/figcaption>/);
});

test("tocar numa foto chama aoSelecionar com o id; tocar na selecionada fecha (null)", () => {
  const chamadas: (string | null)[] = [];
  const arvore = (sel: string | null) => FotosVista({ ...base, selecionada: sel, aoSelecionar: (id: string | null) => chamadas.push(id) });
  const botoes = (sel: string | null) => achar(arvore(sel), (e) => typeof e.props?.["data-testid"] === "string" && String(e.props["data-testid"]).startsWith("v2-foto-tocar-"));
  (botoes(null)[2].props.onClick as () => void)();
  (botoes("f2")[2].props.onClick as () => void)();
  assert.deepEqual(chamadas, ["f2", null]);
});

test("com uma foto selecionada, as ações aparecem (o que vier do assistente), e o botão da foto diz que está aberta", () => {
  const html = renderToStaticMarkup(h(FotosVista, { ...base, selecionada: "f2", acoes: h("p", null, "AÇÕES") }));
  assert.match(html, /data-testid="v2-foto-acoes"[^>]*>.*AÇÕES/);
  assert.match(html, /aria-pressed="true"[^>]*data-testid="v2-foto-tocar-3"/);
  // A selecionada leva o anel (o cn junta classes: a marca tem de sobreviver a ele).
  assert.match(html, /aspect-\[4\/3\] ring-2 ring-forest ring-offset-2" draggable="true" data-testid="v2-foto-3"/);
  assert.equal(conta(html, 'aria-pressed="true"'), 1);
});

test("'Adicionar fotos' chama aoAdicionar", () => {
  let n = 0;
  const [b] = achar(FotosVista({ ...base, aoAdicionar: () => n++ }), (e) => e.props?.["data-testid"] === "v2-fotos-adicionar");
  (b.props.onClick as () => void)();
  assert.equal(n, 1);
});

test("E133/E164: a foto sinalizada leva data-nao-imovel; na 1.ª casa, o selo diz que não pode ser a capa (nunca 'Capa')", () => {
  const sinalizadas = [{ id: "p", url: "/p.webp", naoImovel: true }, ...fotos(2)];
  const html = renderToStaticMarkup(h(FotosVista, { ...base, fotos: sinalizadas }));
  assert.match(html, /data-nao-imovel="1" data-testid="v2-foto-1"/);
  assert.equal(conta(html, 'data-nao-imovel="1"'), 1);
  assert.match(html, /<span class="absolute left-2 top-2 rounded-full bg-white px-2 py-1 text-xs font-semibold text-red-700" data-testid="v2-capa-bloqueada">Não pode ser a capa<\/span>/);
  assert.doesNotMatch(html, />Capa<\/span>/);
  // A sinalizada fora da 1.ª casa: só a marca (o aviso dela vem do assistente, junto da grelha).
  const depois = renderToStaticMarkup(h(FotosVista, { ...base, fotos: [...fotos(2), { id: "p", url: "/p.webp", naoImovel: true }] }));
  assert.match(depois, /data-nao-imovel="1" data-testid="v2-foto-3"/);
  assert.match(depois, />Capa<\/span>/);
  assert.equal(conta(depois, "v2-capa-bloqueada"), 0);
});

test("arquivos soltos na grelha chamam aoSoltarArquivos (o envio de sempre); arrastar uma foto da grelha não", () => {
  const recebidos: File[][] = [];
  const [ol] = achar(FotosVista({ ...base, aoSoltarArquivos: (a: File[]) => recebidos.push(a) }), (e) => e.props?.["data-testid"] === "v2-fotos-grelha");
  const arquivo = new File([new Uint8Array([1])], "f.png", { type: "image/png" });
  const evento = (files: File[]) => ({ preventDefault: () => {}, dataTransfer: { files, types: files.length ? ["Files"] : ["application/x-vn-foto"], getData: () => "" } });
  (ol.props.onDragOver as (e: unknown) => void)(evento([arquivo]));
  (ol.props.onDrop as (e: unknown) => void)(evento([arquivo]));
  (ol.props.onDrop as (e: unknown) => void)(evento([]));
  assert.deepEqual(recebidos.map((a) => a.map((f) => f.name)), [["f.png"]]);
});
