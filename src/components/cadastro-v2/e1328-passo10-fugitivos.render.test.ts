/*
  E1328 (Cadastro v2, etapa D, Passo 10) — mordida da Pista 3 (#4430): três fugitivos (cada mutante troca uma linha e
  passava). As travas medem o handler (sem DOM no node: render-harness/espiao-jsx.mjs guarda as props).
   • R6: a pendência do aceite do termo da IA aponta para a Revisão (valor exato da etapa).
   • R15: o cartão do aceite desmarca — tocar com ele marcado manda false.
   • R17: cada declaração desmarca — o valor desmarcado chega à função que muda a declaração (vista e real).
  Roda: node --test src/components/cadastro-v2/e1328-passo10-fugitivos.render.test.ts
*/
import assert from "node:assert/strict";
import { register } from "node:module";
import { test } from "node:test";
import { createElement as h, isValidElement, type ReactElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { readFileSync } from "node:fs";

register("./render-harness/loader.mjs", import.meta.url);
register("./render-harness/espiao-jsx.mjs", import.meta.url);

type Props = Record<string, unknown>;
// Asserção alterada (E1436 fatia 1, 11/12): as declarações são a peça DeclaracoesBloco, a mesma da etapa 9.
const { AceiteDaRevisao, DeclaracoesBloco } = await import("./etapa-revisao.tsx");
const { prontidaoAnuncio, fatosDaLinha } = await import("../../lib/anuncio/prontidao.ts");
const { ETAPA } = await import("../../lib/anuncio/etapas-ids.ts");

/** Renderiza com o espião ligado e devolve as props guardadas. */
function espiar(el: ReactElement) {
  const espiao = new Map<string, Props>();
  (globalThis as { __espiaoJsx?: Map<string, Props> }).__espiaoJsx = espiao;
  try {
    renderToStaticMarkup(el);
    return espiao;
  } finally {
    delete (globalThis as { __espiaoJsx?: unknown }).__espiaoJsx;
  }
}
/** Os elementos da árvore que a vista devolve (sem descer a componentes): para achar o <input> de cada declaração. */
function elementos(n: ReactNode, fora: ReactElement[] = []): ReactElement[] {
  if (Array.isArray(n)) n.forEach((x) => elementos(x, fora));
  else if (isValidElement(n)) {
    fora.push(n);
    elementos((n.props as { children?: ReactNode }).children, fora);
  }
  return fora;
}

test("R6: a pendência do aceite do termo da IA leva à Revisão (etapa exata)", () => {
  const f = { ...fatosDaLinha({ title: "Apto 2 quartos", city: "Uberlândia" } as never, 0, "none"), aceiteIaOk: false };
  const item = prontidaoAnuncio(f).obrigatorios.find((o) => o.key === "aceite_ia");
  assert.ok(item, "o aceite entra na lista quando se sabe dele");
  assert.equal(item.etapa, ETAPA.revisao);
  assert.equal(item.etapa, 9);
});

test("R15: o cartão do aceite marca e desmarca (tocar com ele marcado manda false)", () => {
  for (const marcado of [true, false]) {
    const recebido: boolean[] = [];
    const espiao = espiar(h(AceiteDaRevisao, { texto: "Li e aceito.", marcado, aoMudar: (v: boolean) => recebido.push(v) }));
    const cartao = espiao.get("<CartaoEscolha>");
    assert.ok(cartao, "o aceite é um CartaoEscolha");
    assert.equal(cartao.on, marcado);
    (cartao.onClick as () => void)();
    assert.deepEqual(recebido, [!marcado], marcado ? "marcado → desmarca" : "desmarcado → marca");
  }
});

test("R17: a caixa de cada declaração desmarca — na vista e na fiação do real", () => {
  // A vista: o onChange de cada caixa manda o checked do evento (false desmarca).
  const recebido: [string, boolean][] = [];
  const declaracoes = ["iptu", "habitavel"].map((chave) => ({ chave, rotulo: chave, marcada: true, aoMudar: (m: boolean) => recebido.push([chave, m]) }));
  // Asserção alterada (E1436 fatia 1, 11/12): as declarações são a peça DeclaracoesBloco, a mesma da etapa 9 e da revisão do protótipo.
  const arvore = (DeclaracoesBloco as (p: Props) => ReactElement)({
    identidade: { titulo: "", texto: "" }, operacoes: [], operacao: null, aoOperacao: () => {}, declaracoes,
  });
  const caixas = elementos(arvore).filter((e) => e.type === "input" && (e.props as Props).type === "checkbox");
  assert.equal(caixas.length, 2, "uma caixa por declaração");
  for (const c of caixas) {
    assert.equal((c.props as Props).checked, true);
    ((c.props as Props).onChange as (e: unknown) => void)({ target: { checked: false } });
  }
  assert.deepEqual(recebido, [["iptu", false], ["habitavel", false]]);

  // O real (etapa-revisar.tsx): o valor de cada caixa vai tal qual à sua chave das declarações, e o aceite vai ao setter.
  // Asserção alterada (E1436 fatia 1, 11/12): as declarações moram na etapa Documentos e confiança (Passo 9); o aceite segue na revisão.
  const REAL = readFileSync(new URL("../../app/(dashboard)/dashboard/imoveis/novo/etapa-revisar.tsx", import.meta.url), "utf8");
  const DOCS = readFileSync(new URL("../../app/(dashboard)/dashboard/imoveis/novo/etapa-documentos.tsx", import.meta.url), "utf8");
  assert.match(DOCS, /\{ chave: "iptu", rotulo: TEXTO_IPTU, marcada: p\.declaracoes\.iptuOk, aoMudar: \(m\) => p\.setDeclaracoes\(\{ \.\.\.p\.declaracoes, iptuOk: m \}\) \}/);
  assert.match(DOCS, /\{ chave: "habitavel", rotulo: TEXTO_HABITAVEL, marcada: p\.declaracoes\.habitavel, aoMudar: \(m\) => p\.setDeclaracoes\(\{ \.\.\.p\.declaracoes, habitavel: m \}\) \}/);
  assert.match(REAL, /<AceiteDaRevisao\s+texto=\{TERMO_IA_TEXTO\}\s+marcado=\{p\.aceitouIa\}\s+aoMudar=\{p\.setAceitouIa\}/);
});
