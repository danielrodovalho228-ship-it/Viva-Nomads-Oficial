/*
  E1328 (Cadastro v2, etapa D, Passo 10) — prova de RENDERIZAÇÃO da RevisaoVista, a peça que o protótipo e o assistente
  real partilham (os .tsx reais; só as bordas são dublês, render-harness/loader.mjs).
  A vista não sabe de onde vêm os rótulos (o que falta, as operações, as declarações): quem chama dá-os. Prende o
  desenho aprovado: o título da lista, os grupos por passo com o "Resolver", a identidade, "Quem opera o imóvel?" sem
  nada escolhido de início (W-3), as declarações por marcar, o que trava junto do bloco (W-1) e o motivo no telemóvel.
  Roda: node --test src/components/cadastro-v2/e1328-passo10.render.test.ts
*/
import assert from "node:assert/strict";
import { register } from "node:module";
import { test } from "node:test";
import { createElement as h, type ReactElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";

register("./render-harness/loader.mjs", import.meta.url);

// Asserção alterada (E1436 fatia 1, 11/12): a RevisaoVista recebe a identidade, quem opera e as declarações em `documentos` (as mesmas peças da etapa 9, DocumentosVista); o protótipo do v2 dá-as. O desenho e a ordem são os de antes.
const { AceiteDaRevisao, RevisaoVista: Vista, OperacaoBloco, DeclaracoesBloco } = await import("./etapa-revisao.tsx");
const { REVISAO, ESTADO_IDENTIDADE, TEXTO_IDENTIDADE } = await import("../../lib/prototipos/cadastro/textos.ts");
const { OPERACOES } = await import("../../lib/anuncio/operacao.ts");

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const RevisaoVista = (p: any) =>
  Vista({ ...p, documentos: { identidade: p.identidade, operacoes: p.operacoes, operacao: p.operacao, aoOperacao: p.aoOperacao, juntoOperacao: p.juntoOperacao, declaracoes: p.declaracoes, juntoDeclaracoes: p.juntoDeclaracoes } });

const nada = () => {};
const base = {
  erro: null,
  grupos: [
    // Asserção alterada (etapa 10: um "Resolver" por item, 11/12): o Resolver passou do grupo para cada item.
    { n: 2, nome: "Fotos", itens: [{ texto: "Mais 3 fotos (mínimo 8)", resolver: h("a", { href: "#2" }, "Resolver") }] },
    { n: 10, nome: "Revisão", itens: [{ texto: "Quem opera o imóvel", resolver: null }, { texto: "3 declarações", resolver: null }] },
  ],
  total: 3,
  identidade: { titulo: ESTADO_IDENTIDADE.nao_enviada, texto: TEXTO_IDENTIDADE },
  operacoes: OPERACOES.map((o) => ({ valor: o.valor, rotulo: o.rotulo })),
  operacao: null,
  aoOperacao: nada,
  declaracoes: [
    { chave: "iptu", rotulo: "O IPTU do imóvel está em dia.", marcada: false, aoMudar: nada },
    { chave: "consumo", rotulo: "Água, luz e gás estão ligados.", marcada: false, aoMudar: nada },
  ],
  antes: { documento: h("div", { "data-testid": "doc-imovel" }, "d"), aceite: h("div", { "data-testid": "aceite" }, "a") },
};
const marcado = (html: string, valor: string) => new RegExp(`<input type="radio"[^>]* checked=""[^>]* value="${valor}"`).test(html);

function achar(no: ReactNode, pred: (e: ReactElement<Record<string, unknown>>) => boolean): ReactElement<Record<string, unknown>>[] {
  if (!no || typeof no !== "object") return [];
  if (Array.isArray(no)) return no.flatMap((x) => achar(x, pred));
  const e = no as ReactElement<Record<string, unknown>>;
  return [...(pred(e) ? [e] : []), ...achar(e.props?.children as ReactNode, pred)];
}

test("a lista: 'Para publicar, falta: N', um grupo por passo com os itens e um 'Resolver' por item, de quem chama", () => {
  const html = renderToStaticMarkup(h(RevisaoVista, base));
  // Asserção alterada (etapa 10, 11/12): o título é "Para publicar, falta: N" e o "Resolver" fica em cada item.
  assert.match(html, /<h2 id="falta-titulo" class="text-lg font-semibold text-ink">Para publicar, falta: 3<\/h2>/);
  assert.match(html, /<p class="text-sm font-semibold text-ink">2. Fotos<\/p><ul class="mt-1 text-sm text-muted"><li class="flex min-h-11 items-center justify-between gap-4"><span>Mais 3 fotos \(mínimo 8\)<\/span><a href="#2">Resolver<\/a><\/li><\/ul>/);
  assert.match(html, /10. Revisão<\/p><ul class="mt-1 text-sm text-muted"><li class="[^"]*"><span>Quem opera o imóvel<\/span><\/li><li class="[^"]*"><span>3 declarações<\/span><\/li><\/ul><\/li>/, "sem 'Resolver' quando quem chama não dá");
});

test("nada a resolver: o título diz que está pronto e não há lista nem motivo", () => {
  const html = renderToStaticMarkup(h(RevisaoVista, { ...base, grupos: [], total: 0, motivo: null }));
  assert.match(html, />Tudo pronto para publicar<\/h2>/);
  assert.doesNotMatch(html, /divide-y divide-line rounded-lg border border-line bg-white">\s*<li class="flex items-start/);
  assert.doesNotMatch(html, /v2-publicar-motivo/);
});

test("E557: nada na lista mas a publicação travada (o aceite, as declarações): o título diz o que falta, nunca 'pronto'", () => {
  const html = renderToStaticMarkup(h(RevisaoVista, { ...base, grupos: [], total: 0, travado: "Falta: aceite do texto gerado" }));
  assert.match(html, /<h2 id="falta-titulo" class="text-lg font-semibold text-ink">Falta: aceite do texto gerado<\/h2>/);
  assert.doesNotMatch(html, /Tudo pronto para publicar/);
  // Com itens na lista, a conta manda (o que fica fora dela vai no motivo).
  // Asserção alterada (etapa 10, 11/12): "Para publicar, falta: N".
  assert.match(renderToStaticMarkup(h(RevisaoVista, { ...base, travado: "x" })), />Para publicar, falta: 3<\/h2>/);
});

test("W-3: 'Quem opera o imóvel?' sem nada escolhido de início; escolhido, só ele marcado", () => {
  const vazio = renderToStaticMarkup(h(RevisaoVista, base));
  assert.match(vazio, /<legend class="text-lg font-semibold text-ink">Quem opera o imóvel\?<\/legend>/);
  for (const o of OPERACOES) assert.ok(!marcado(vazio, o.valor), `${o.valor} nasce por escolher`);
  const um = renderToStaticMarkup(h(RevisaoVista, { ...base, operacao: "subleased" }));
  assert.deepEqual(OPERACOES.filter((o) => marcado(um, o.valor)).map((o) => o.valor), ["subleased"]);
});

test("as declarações: uma caixa por linha, marcada só quando quem chama diz", () => {
  const html = renderToStaticMarkup(h(RevisaoVista, { ...base, declaracoes: [{ ...base.declaracoes[0], marcada: true }, base.declaracoes[1]] }));
  assert.match(html, /<legend class="text-lg font-semibold text-ink">Declarações<\/legend>/);
  assert.match(html, /data-testid="v2-declaracao-iptu"[^>]*><input type="checkbox"[^>]* checked=""/);
  assert.match(html, /data-testid="v2-declaracao-consumo"[^>]*><input type="checkbox"(?![^>]*checked)[^>]*\/>Água, luz e gás estão ligados\./);
});

test("a identidade: o estado e a frase de que é opcional", () => {
  const html = renderToStaticMarkup(h(RevisaoVista, base));
  assert.match(html, /<section aria-labelledby="identidade-titulo" data-testid="v2-identidade-revisao"><h2 id="identidade-titulo" class="text-lg font-semibold text-ink">Identidade não enviada<\/h2><p class="mt-1 text-sm text-muted">Verificar a sua identidade é opcional e não impede a publicação\.<\/p><\/section>/);
});

test("o erro de publicar abre o passo; o motivo do telemóvel fecha-o", () => {
  const html = renderToStaticMarkup(h(RevisaoVista, { ...base, erro: "Não foi possível publicar agora.", motivo: REVISAO.publicarMotivo(3) }));
  assert.match(html, /^<div class="grid gap-8"><p role="alert"[^>]* data-testid="v2-erro">Não foi possível publicar agora\.<\/p>/);
  assert.match(html, /<p class="text-sm text-muted sm:hidden" data-testid="v2-publicar-motivo">Resolva os 3 itens acima para publicar\.<\/p><\/div>$/);
});

test("W-1 + decisão de 06/12: depois das declarações, o 'Antes de publicar' (documento, aceite), depois `junto` e o motivo", () => {
  const html = renderToStaticMarkup(h(RevisaoVista, { ...base, motivo: "m", junto: h("p", { "data-testid": "trava" }, "x"), juntoOperacao: h("p", { "data-testid": "doc-operacao" }, "y") }));
  const ordem = ["v2-revisao-falta", "v2-identidade-revisao", "Quem opera o imóvel?", "doc-operacao", ">Declarações<", ">Antes de publicar<", "doc-imovel", "data-testid=\"aceite\"", "trava", "v2-publicar-motivo"].map((t) => html.indexOf(t));
  assert.ok(ordem.every((i) => i > 0), JSON.stringify(ordem));
  assert.deepEqual([...ordem].sort((a, b) => a - b), ordem, "lista → identidade → quem opera (e o seu documento) → declarações → antes de publicar (documento, aceite) → junto → motivo");
  assert.match(html, /<section aria-labelledby="antes-titulo" data-testid="v2-revisao-antes"><h2 id="antes-titulo" class="text-lg font-semibold text-ink">Antes de publicar<\/h2><div class="mt-3 grid gap-4"><div data-testid="doc-imovel">d<\/div><div data-testid="aceite">a<\/div><\/div><\/section>/);
});

test("o aceite do 'Antes de publicar': nasce por marcar (W-3), o toque chama quem manda; já aceite, uma linha", () => {
  const vazio = renderToStaticMarkup(h(AceiteDaRevisao, { texto: "Revisei.", marcado: false, aoMudar: nada }));
  assert.match(vazio, /data-testid="aceite-ia"/);
  assert.match(vazio, /role="checkbox"[^>]*aria-checked="false"/);
  assert.match(renderToStaticMarkup(h(AceiteDaRevisao, { texto: "Revisei.", marcado: true, aoMudar: nada })), /aria-checked="true"/);
  const aviso = renderToStaticMarkup(h(AceiteDaRevisao, { texto: "Revisei.", marcado: false, aoMudar: nada, aviso: "Mudou." }));
  assert.match(aviso, /^<p role="status" class="text-sm font-medium text-ink" data-testid="aceite-ia-aviso">Mudou\.<\/p><div data-testid="aceite-ia">/);
  const ja = renderToStaticMarkup(h(AceiteDaRevisao, { texto: "Revisei.", marcado: false, aoMudar: nada, jaAceito: "Aceito em 01/12." }));
  assert.equal(ja, '<p class="text-sm text-muted" data-testid="aceite-ia-ja-aceito">Aceito em 01/12.</p>');
  const mudou: boolean[] = [];
  const arvore = AceiteDaRevisao({ texto: "Revisei.", marcado: false, aoMudar: (m: boolean) => mudou.push(m) });
  (achar(arvore, (e) => typeof e.props?.onClick === "function")[0].props.onClick as () => void)();
  assert.deepEqual(mudou, [true]);
});

test("os cliques: cada operação e cada declaração chamam o seu handler", () => {
  const chamadas: string[] = [];
  // Asserção alterada (E1436 fatia 1, 11/12): os blocos são peças próprias (OperacaoBloco, DeclaracoesBloco), as mesmas da etapa 9.
  const docs = {
    ...base,
    aoOperacao: (v: string) => chamadas.push(`op:${v}`),
    declaracoes: base.declaracoes.map((d) => ({ ...d, aoMudar: (v: boolean) => chamadas.push(`${d.chave}:${v}`) })),
  };
  const arvore = [OperacaoBloco(docs), DeclaracoesBloco(docs)];
  for (const l of achar(arvore, (e) => typeof e.props?.aoEscolher === "function" && e.props?.nome === "operacao")) (l.props.aoEscolher as () => void)();
  for (const c of achar(arvore, (e) => e.type === "input" && e.props?.type === "checkbox")) (c.props.onChange as (ev: unknown) => void)({ target: { checked: true } });
  assert.deepEqual(chamadas, ["op:own", "op:subleased", "op:managed", "iptu:true", "consumo:true"]);
});

test("o que as declarações pedem a mais (a convenção do real) fica dentro do grupo, depois das caixas", () => {
  const html = renderToStaticMarkup(h(RevisaoVista, { ...base, juntoDeclaracoes: h("fieldset", { "data-testid": "convencao" }, "c") }));
  assert.match(html, /data-testid="v2-declaracao-consumo"[\s\S]*<\/ul><fieldset data-testid="convencao">c<\/fieldset><\/fieldset>/);
});

test("o motivo com `aoMotivo` é um botão com o mesmo desenho e alvo de 44 px (leva ao que falta, E260); sem ele, texto", () => {
  const texto = renderToStaticMarkup(h(RevisaoVista, { ...base, motivo: "m" }));
  assert.match(texto, /<p class="text-sm text-muted sm:hidden" data-testid="v2-publicar-motivo">m<\/p>/);
  let tocou = 0;
  const arvore = RevisaoVista({ ...base, motivo: "m", aoMotivo: () => tocou++ });
  const html = renderToStaticMarkup(arvore);
  assert.match(html, /<button type="button" class="alvo-toque block text-left text-sm text-muted sm:hidden" data-testid="v2-publicar-motivo">m<\/button>/);
  (achar(arvore, (e) => e.props?.["data-testid"] === "v2-publicar-motivo")[0].props.onClick as () => void)();
  assert.equal(tocou, 1);
});
