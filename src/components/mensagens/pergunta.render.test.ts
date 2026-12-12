/*
  Mensagens, fatia 2 — as peças REAIS da pergunta (pergunta.tsx) contra os mockups aprovados (telas 3, 4 e 10).
  Roda: node --test --experimental-strip-types src/components/mensagens/pergunta.render.test.ts
*/
import { register } from "node:module";
import { test } from "node:test";
import assert from "node:assert/strict";

register("./pergunta-harness/loader.mjs", import.meta.url);

const { createElement } = await import("react");
const { renderToStaticMarkup } = await import("react-dom/server");
const { SeloQuemPergunta, PreviaSeloDaPergunta, BarraEnvioTravado } = await import("./pergunta.tsx");

const texto = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
const render = (el: unknown) => renderToStaticMarkup(el as never);
declare global {
  var __IDENT: unknown;
}

test("PR-1 (tela 3): 'Quem pergunta' com as linhas confirmadas e a nota; sem linhas não há selo", () => {
  const html = render(createElement(SeloQuemPergunta, { titulo: "Quem pergunta", linhas: ["Identidade confirmada pela CAF", "E-mail verificado"], testid: "conversa-quem-pergunta" }));
  assert.equal(texto(html), "Quem pergunta Identidade confirmada pela CAF E-mail verificado Só aparece o que a Viva confirmou de verdade.");
  assert.match(html, /data-testid="conversa-quem-pergunta"/);
  assert.equal(render(createElement(SeloQuemPergunta, { titulo: "Quem pergunta", linhas: [], testid: "x" })), "");
});

test("PR-2 (tela 10): a prévia 'O que Paulo vai ver' — com a identidade confirmada entra a linha; sem ela, só o nome e a pergunta", () => {
  globalThis.__IDENT = { identidade: { estado: "confirmada" } };
  const com = texto(render(createElement(PreviaSeloDaPergunta, { nomeDono: "Paulo Mendes" })));
  assert.equal(com, "O que Paulo vai ver O seu nome e a pergunta Identidade confirmada Só aparece o que a Viva confirmou de verdade.");
  globalThis.__IDENT = { identidade: { estado: "vencida" } };
  const sem = texto(render(createElement(PreviaSeloDaPergunta, { nomeDono: null })));
  assert.equal(sem, "O que o proprietário vai ver O seu nome e a pergunta Só aparece o que a Viva confirmou de verdade.");
  globalThis.__IDENT = null;
  assert.doesNotMatch(render(createElement(PreviaSeloDaPergunta, { nomeDono: "Paulo" })), /Identidade/);
});

test("PR-3 (tela 4): a barra 'Envio travado.' com o motivo da regra no alvo de sempre", () => {
  const html = render(createElement(BarraEnvioTravado, { testid: "resposta-rapida-bloqueada", children: "Tire telefone do texto." }));
  assert.match(html, /^<p role="alert"[^>]*data-testid="conversa-envio-travado"><strong[^>]*>Envio travado\.<\/strong> <span data-testid="resposta-rapida-bloqueada">Tire telefone do texto\.<\/span><\/p>$/);
});
