/*
  E1328 (Cadastro v2, etapa D, Passo 7 — Título e descrição) — prova de RENDERIZAÇÃO da TituloVista, a peça que o
  protótipo e o assistente real partilham, e da EtapaTitulo / SugestaoDescricao do real (os .tsx reais; só as bordas são
  dublês, render-harness/loader.mjs). Prende o que sai na tela: "Título" e "Descrição" com o contador "N de MÁX" (60 e
  600); a "Sugestão" com a ajuda e "Editar e usar" só quando há sugestão; nada mais no bloco; o erro com a frase aprovada
  junto da descrição (o contador fica vermelho); os campos nascem vazios, sem placeholder (W-3); o que só o real tem (a
  marca de sugerido, os avisos do título, o erro do título) só quando há o que dizer (W-1).
  Roda: node --test src/components/cadastro-v2/e1328-passo7.render.test.ts
*/
import assert from "node:assert/strict";
import { register } from "node:module";
import { test } from "node:test";
import { createElement as h, type JSX } from "react";
import { renderToStaticMarkup } from "react-dom/server";

register("./render-harness/loader.mjs", import.meta.url);
register("./render-harness/espiao-jsx.mjs", import.meta.url);

const { TituloVista } = await import("./etapa-titulo.tsx");
const { EtapaTitulo, SugestaoDescricao } = await import("../../app/(dashboard)/dashboard/imoveis/novo/etapa-titulo.tsx");
const { ERRO_DA_ETAPA, TITULO } = await import("../../lib/prototipos/cadastro/textos.ts");
const { TEXTO_PREPARANDO_SUGESTAO } = await import("../../lib/anuncio/texto-sugerido.ts");

const nada = () => {};
const SUGESTAO = "Apartamento mobiliado no Santa Mônica, com 2 quartos e mesa de trabalho";
const vista = (props: Record<string, unknown>) => renderToStaticMarkup(h(TituloVista, { titulo: "", aoTitulo: nada, descricao: "", aoDescricao: nada, ...props } as never));
const real = (props: Record<string, unknown>) =>
  renderToStaticMarkup(
    h(EtapaTitulo, {
      title: "",
      setTitle: nada,
      description: "",
      setDescription: nada,
      sugeridoTitulo: false,
      sugeridoDescricao: false,
      sugestaoTitulo: null,
      aoUsarSugestao: nada,
      erros: {},
      bairro: "",
      tipo: "",
      quartos: "",
      ...props,
    } as never),
  );
const textos = (html: string) => html.replace(/<[^>]+>/g, "\n").split("\n").map((t) => t.trim()).filter(Boolean);
const campo = (html: string, tag: "input" | "textarea") => html.match(new RegExp(`<${tag}[^>]*>`))?.[0] ?? "";

test("o protótipo vazio: Título 0 de 60, Descrição 0 de 600 — nada mais; sem placeholder (W-3)", () => {
  const html = vista({});
  assert.deepEqual(textos(html), [TITULO.titulo, "0 de 60", TITULO.descricao, "0 de 600"]);
  assert.equal(TITULO.maxTitulo, 60);
  assert.equal(TITULO.maxDescricao, 600);
  assert.match(campo(html, "input"), /maxLength="60"/);
  assert.match(campo(html, "textarea"), /maxLength="600"/);
  assert.match(campo(html, "textarea"), /rows="5"/);
  assert.doesNotMatch(html, /placeholder=|v2-sugestao-ia|v2-erro/);
});

test("com sugestão: a Sugestão, o texto, a ajuda e 'Editar e usar', depois dos campos; os contadores contam", () => {
  const html = vista({ titulo: "Apartamento mobiliado perto da UFU", sugestao: SUGESTAO });
  assert.deepEqual(textos(html), [TITULO.titulo, "34 de 60", TITULO.descricao, "0 de 600", TITULO.sugestao, SUGESTAO, TITULO.sugestaoAjuda, TITULO.usar]);
  assert.equal(TITULO.usar, "Editar e usar");
  assert.match(html, /data-testid="v2-sugestao-usar"/);
});

test("o erro: a frase aprovada junto da descrição, o contador vermelho, a borda e o aria", () => {
  const html = vista({ descricao: "Apartamento perto da UFU.", erro: ERRO_DA_ETAPA[7].mensagem });
  assert.deepEqual(textos(html), [TITULO.titulo, "0 de 60", TITULO.descricao, "25 de 600", "Apartamento perto da UFU.", ERRO_DA_ETAPA[7].mensagem]);
  assert.equal(ERRO_DA_ETAPA[7].mensagem, "A descrição precisa de pelo menos 60 caracteres.");
  assert.match(html, /<span class="text-xs font-semibold text-red-700">25 de 600<\/span>/);
  assert.match(campo(html, "textarea"), /aria-invalid="true"/);
  assert.match(campo(html, "textarea"), /aria-describedby="descricao-erro"/);
  assert.match(campo(html, "textarea"), /border-red-700/);
  assert.doesNotMatch(campo(html, "input"), /aria-invalid|border-red-700/);
});

test("o real: os mesmos textos do desenho, com os testids de sempre; nada mais quando não há o que dizer (W-1)", () => {
  const html = real({ title: "Apartamento mobiliado perto da UFU", sugestaoTitulo: SUGESTAO });
  assert.deepEqual(textos(html), [TITULO.titulo, "34 de 60", TITULO.descricao, "0 de 600", TITULO.sugestao, SUGESTAO, TITULO.sugestaoAjuda, TITULO.usar]);
  assert.match(campo(html, "input"), /data-testid="cadastro-titulo"/);
  assert.match(campo(html, "textarea"), /data-testid="cadastro-descricao"/);
  assert.doesNotMatch(html, /placeholder=|Sugerido|titulo-avisos|ia-resumo|sugestao-cartao/);
});

test("o real: a Sugestão mostra o título sugerido inteiro, como o desenho (72 > 60); sem sugestão, sem a secção", () => {
  assert.ok(SUGESTAO.length > TITULO.maxTitulo);
  assert.ok(textos(real({ sugestaoTitulo: SUGESTAO })).includes(SUGESTAO));
  assert.doesNotMatch(real({ sugestaoTitulo: null }), /v2-sugestao-ia/);
});

test("o real: o erro do título e o da descrição junto de cada campo; a marca de sugerido só quando é sugerido", () => {
  const html = real({ erros: { titulo: "Dê um título ao anúncio (mín. 3 caracteres).", descricao: ERRO_DA_ETAPA[7].mensagem }, sugeridoTitulo: true, sugeridoDescricao: true });
  const t = textos(html);
  assert.ok(t.indexOf("Dê um título ao anúncio (mín. 3 caracteres).") < t.indexOf(TITULO.descricao), "o erro do título junto do título");
  assert.ok(t.indexOf(ERRO_DA_ETAPA[7].mensagem) > t.indexOf(TITULO.descricao), "o erro da descrição junto da descrição");
  assert.match(campo(html, "input"), /aria-describedby="titulo-erro"/);
  assert.equal((html.match(/Sugerido/g) ?? []).length, 2);
});

test("o real: os avisos de consistência do título aparecem junto dele quando há o que dizer", () => {
  const html = real({ title: "Casa com 3 quartos no Centro", bairro: "Centro", tipo: "apartamento", quartos: "1" });
  assert.match(html, /Confira se está certo/);
});

test("o grupo da descrição: o 'a caminho', o aviso do limite, a sugestão com 'Usar' e 'Gerar de novo' só com a IA", () => {
  const ia = renderToStaticMarkup(h(SugestaoDescricao, { estado: "ia", aviso: null, descricao: "Uma descrição sugerida.", usar: nada, gerarDeNovo: nada }));
  assert.match(ia, /data-testid="sugestao-descricao">Uma descrição sugerida\./);
  assert.match(ia, /data-testid="sugestao-usar"/);
  assert.match(ia, /data-testid="sugestao-gerar-de-novo"/);
  const modelo = renderToStaticMarkup(h(SugestaoDescricao, { estado: "modelo", aviso: "Você usou as sugestões de hoje.", descricao: "Texto pronto.", usar: nada, gerarDeNovo: nada }));
  assert.doesNotMatch(modelo, /sugestao-gerar-de-novo/);
  assert.match(modelo, /data-testid="sugestao-aviso"[^>]*>Você usou as sugestões de hoje\./);
  const carregando = renderToStaticMarkup(h(SugestaoDescricao, { estado: "carregando", aviso: null, descricao: "velha", usar: nada, gerarDeNovo: nada }));
  assert.ok(carregando.includes(TEXTO_PREPARANDO_SUGESTAO));
  assert.doesNotMatch(carregando, /sugestao-usar|velha/);
});

// ── Fugitivos da Pista 3 (#4442): o real (sem hooks: EtapaTitulo chama-se como função). ──
const daVista = (props: Record<string, unknown>) =>
  (EtapaTitulo as unknown as (p: Record<string, unknown>) => JSX.Element)({
    title: "", setTitle: nada, description: "", setDescription: nada, sugeridoTitulo: false, sugeridoDescricao: false,
    sugestaoTitulo: null, aoUsarSugestao: nada, erros: {}, bairro: "", tipo: "", quartos: "", ...props,
  }).props;

test("H11: o selo Sugerido da descrição é o da descrição — título sugerido não o põe, e o inverso", () => {
  const soTitulo = real({ sugeridoTitulo: true, sugeridoDescricao: false });
  const t1 = textos(soTitulo);
  assert.equal(t1.filter((x) => x.includes("Sugerido")).length, 1);
  assert.ok(t1.findIndex((x) => x.includes("Sugerido")) < t1.indexOf(TITULO.descricao), "o selo fica junto do título");
  assert.equal(daVista({ sugeridoTitulo: true, sugeridoDescricao: false }).juntoDescricao, null);
  const soDescricao = real({ sugeridoTitulo: false, sugeridoDescricao: true });
  const t2 = textos(soDescricao);
  assert.equal(t2.filter((x) => x.includes("Sugerido")).length, 1);
  assert.ok(t2.findIndex((x) => x.includes("Sugerido")) > t2.indexOf(TITULO.descricao), "o selo fica junto da descrição");
  assert.notEqual(daVista({ sugeridoTitulo: false, sugeridoDescricao: true }).juntoDescricao, null);
});

test("H15: o botão 'Editar e usar' chama a função própria de usar a sugestão, não a de escrever o título", () => {
  const chamadas: string[] = [];
  const v = daVista({ sugestaoTitulo: SUGESTAO, aoUsarSugestao: () => chamadas.push("usar"), setTitle: (t: string) => chamadas.push(`escrever:${t}`) });
  v.aoUsar();
  assert.deepEqual(chamadas, ["usar"]);
  assert.equal(v.sugestao, SUGESTAO);
});

/** O clique sem DOM: render-harness/espiao-jsx.mjs guarda as props do primeiro elemento com cada data-testid. */
const espiar = (el: Parameters<typeof renderToStaticMarkup>[0]) => {
  const espiao = new Map<string, Record<string, unknown>>();
  (globalThis as { __espiaoJsx?: unknown }).__espiaoJsx = espiao;
  try {
    renderToStaticMarkup(el);
  } finally {
    delete (globalThis as { __espiaoJsx?: unknown }).__espiaoJsx;
  }
  return espiao;
};

test("H15 (clique): carregar em 'Editar e usar' na vista chama aoUsar — e, no real, a função de usar, não a de escrever o título", () => {
  const naVista: string[] = [];
  const botao = espiar(h(TituloVista, { titulo: "", aoTitulo: () => naVista.push("escrever"), descricao: "", aoDescricao: nada, sugestao: SUGESTAO, aoUsar: () => naVista.push("usar") } as never)).get("v2-sugestao-usar");
  assert.ok(botao, "o botão aparece com sugestão");
  (botao.onClick as () => void)();
  assert.deepEqual(naVista, ["usar"]);

  const noReal: string[] = [];
  const doReal = espiar(
    h(EtapaTitulo, {
      title: "", setTitle: (t: string) => noReal.push(`escrever:${t}`), description: "", setDescription: nada, sugeridoTitulo: false, sugeridoDescricao: false,
      sugestaoTitulo: SUGESTAO, aoUsarSugestao: () => noReal.push("usar"), erros: {}, bairro: "", tipo: "", quartos: "",
    } as never),
  ).get("v2-sugestao-usar");
  assert.ok(doReal, "o botão aparece no real com sugestão");
  (doReal.onClick as () => void)();
  assert.deepEqual(noReal, ["usar"]);
});
