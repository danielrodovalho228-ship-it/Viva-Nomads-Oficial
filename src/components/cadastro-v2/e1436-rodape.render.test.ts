/*
  E1436 (fatia 1) — o rodapé do celular cabe em 390 px. No mockup a barra tem só "← Voltar", "Salvar e sair" e
  "Continuar →"; o estado da gravação mora na faixa "Guardado automaticamente" logo acima. Com a faixa, o texto
  "Guardado há…" do rodapé fica só para o leitor de ecrã no celular (no computador continua à vista) — senão, as
  quatro peças empurram o "Continuar" para fora da tela (varreduras 66/73/74: 16–20 px além da direita a 390).
  Roda: node --test src/components/cadastro-v2/e1436-rodape.render.test.ts
*/
import assert from "node:assert/strict";
import { register } from "node:module";
import { test } from "node:test";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";

register("./render-harness/loader.mjs", import.meta.url);

const { RodapeCadastro } = await import("./rodape-cadastro.tsx");

const base = {
  n: 3,
  total: 10,
  voltar: { onClick: () => {} },
  guardado: "Guardado há 1 min",
  primario: h("button", { "data-testid": "continuar" }, "Continuar"),
  ids: { rodape: "assistente-rodape", voltar: "cadastro-voltar", guardado: "estado-salvamento" },
};

const classeGuardado = (html: string) => html.match(/<p class="([^"]*)"[^>]*data-testid="estado-salvamento"/)?.[1] ?? "";

test("com a faixa: o 'Guardado há' do rodapé sai da vista no celular e volta no computador", () => {
  const html = renderToStaticMarkup(h(RodapeCadastro, { ...base, faixa: h("p", { "data-testid": "faixa-guardado" }, "Guardado automaticamente") }));
  assert.ok(html.includes("faixa-guardado"));
  const c = classeGuardado(html).split(/\s+/);
  assert.ok(c.includes("sr-only") && c.includes("sm:not-sr-only"), c.join(" "));
});

test("sem a faixa (protótipo v2): o 'Guardado há' continua à vista em todas as larguras", () => {
  const html = renderToStaticMarkup(h(RodapeCadastro, base));
  assert.ok(!classeGuardado(html).split(/\s+/).includes("sr-only"), classeGuardado(html));
});
