/*
  Mobiliado bloqueia a publicação (coordenador, 11/12) — prova de RENDERIZAÇÃO no Passo 5.2 (ObrigatoriosVista, a peça
  que o protótipo e o assistente partilham): a pergunta obrigatória com "Sim" e "Ainda não, vou mobiliar"; com a segunda,
  o aviso de que o anúncio fica em rascunho. A caixa "Mobiliado completo" sai das extras (5.3): uma pergunta só.
  Roda: node --test src/components/cadastro-v2/e-mobiliado.render.test.ts
*/
import assert from "node:assert/strict";
import { register } from "node:module";
import { test } from "node:test";
import { createElement as h, isValidElement, type ReactElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";

register("./render-harness/loader.mjs", import.meta.url);

const { ObrigatoriosVista, ExtrasVista } = await import("./etapa-comodidades.tsx");
const { fichaVazia } = await import("../../lib/ficha-dentro/ficha-dentro.ts");
const { AMENITY_GROUPS } = await import("../../lib/amenities.ts");
const { AJUDA_MOBILIADO, PERGUNTA_MOBILIADO } = await import("../../lib/anuncio/mobiliado-publicar.ts");

const nada = () => {};
const esc = (t: string) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const priv = { semCamerasInterior: false, camerasExternas: "", tipoAcesso: null, senhaTrocadaEstadia: false };
const base = { mbps: "", aoMbps: nada, semInternet: false, privacidade: priv, aoPrivacidade: nada, ficha: fichaVazia(1), aoFicha: nada };

function achar(no: ReactNode, pred: (e: ReactElement<Record<string, unknown>>) => boolean): ReactElement<Record<string, unknown>>[] {
  const out: ReactElement<Record<string, unknown>>[] = [];
  const andar = (n: ReactNode) => {
    if (Array.isArray(n)) return n.forEach(andar);
    if (!isValidElement(n)) return;
    const e = n as ReactElement<Record<string, unknown>>;
    if (pred(e)) out.push(e);
    andar(e.props.children as ReactNode);
  };
  andar(no);
  return out;
}

test("5.2: a pergunta obrigatória, primeira dos obrigatórios, com 'Sim' e 'Ainda não, vou mobiliar'", () => {
  const html = renderToStaticMarkup(h(ObrigatoriosVista, { ...base, mobiliado: true, aoMobiliado: nada }));
  assert.match(html, /^<div class="mt-6 space-y-4" data-testid="v2-obrigatorios"><fieldset[^>]*data-testid="v2-mobiliado">/);
  assert.match(html, new RegExp(`<legend[^>]*>${esc(PERGUNTA_MOBILIADO)}<span data-testid="marca-obrigatorio">`));
  assert.match(html, /data-testid="v2-mobiliado-sim"><input type="radio"[^>]* name="mobiliado" checked="" value="sim"\/>Sim<\/label>/);
  assert.match(html, /data-testid="v2-mobiliado-ainda-nao"><input type="radio"[^>]* name="mobiliado" value="ainda-nao"\/>Ainda não, vou mobiliar<\/label>/);
  assert.doesNotMatch(html, /v2-mobiliado-aviso/, "com 'Sim', nenhum aviso");
});

test("5.2: com 'Ainda não, vou mobiliar', marcada e com o aviso do rascunho; tocar chama aoMobiliado", () => {
  const html = renderToStaticMarkup(h(ObrigatoriosVista, { ...base, mobiliado: false, aoMobiliado: nada }));
  assert.match(html, /checked="" value="ainda-nao"/);
  assert.match(html, new RegExp(`data-testid="v2-mobiliado-aviso">${esc(AJUDA_MOBILIADO)}</p>`));
  const escolhas: boolean[] = [];
  const arvore = (ObrigatoriosVista as (p: unknown) => ReactNode)({ ...base, mobiliado: true, aoMobiliado: (v: boolean) => escolhas.push(v) });
  const linhas = achar(arvore, (e) => typeof e.props.testid === "string" && (e.props.testid as string).startsWith("v2-mobiliado-"));
  assert.equal(linhas.length, 2);
  for (const l of linhas.reverse()) (l.props.aoEscolher as () => void)();
  assert.deepEqual(escolhas, [false, true]);
});

test("5.3: a caixa 'Mobiliado completo' não aparece nas extras nem conta nos escolhidos", () => {
  const html = renderToStaticMarkup(h(ExtrasVista, { grupos: AMENITY_GROUPS, escolhidos: new Set(["mobiliado"]), erro: null, aoAlternar: nada }));
  assert.ok(AMENITY_GROUPS.some((g) => g.items.some((i) => i.key === "mobiliado")), "a comodidade continua no catálogo (busca, anúncio)");
  assert.doesNotMatch(html, /v2-extra-mobiliado|Mobiliado completo/);
  assert.doesNotMatch(html, /escolhido/);
});
