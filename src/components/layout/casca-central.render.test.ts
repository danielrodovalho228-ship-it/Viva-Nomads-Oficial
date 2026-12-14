/*
  Central da equipe — a casca da Central desenhada de verdade (o .tsx real, no harness casca-central-harness). Pista 4 no
  #4610 (decisão do Gerente, 12/12): o cabeçalho do mockup aprovado e o "← Voltar" na tela; nada da casca do admin.
  Roda: node --test src/components/layout/casca-central.render.test.ts
*/
import assert from "node:assert/strict";
import { register } from "node:module";
import { test } from "node:test";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";

register("./casca-central-harness/loader.mjs", import.meta.url);
const { CascaCentral } = await import("./casca-central.tsx");

const html = renderToStaticMarkup(h(CascaCentral, null, h("h1", null, "Registo de acções")));
const cabecalho = html.slice(html.indexOf("<header"), html.indexOf("</header>") + 9);

test("o cabeçalho branco: o logo (para o início da Central), a pílula e o avatar EQ, por esta ordem", () => {
  assert.match(cabecalho, /^<header[^>]*data-testid="central-cabecalho"/);
  assert.match(cabecalho, /^<header[^>]*class="[^"]*\bbg-white\b/);
  const logo = cabecalho.indexOf('href="/admin"');
  const pilula = cabecalho.indexOf('data-testid="central-pilula"');
  const avatar = cabecalho.indexOf('data-testid="central-avatar"');
  assert.ok(logo > 0 && pilula > logo && avatar > pilula, "logo, pílula, avatar");
  assert.match(cabecalho, /data-logo/);
  assert.match(cabecalho, /data-testid="central-pilula"[^>]*>Central da equipe</);
  assert.match(cabecalho, /data-testid="central-avatar"[^>]*>EQ</);
  assert.match(cabecalho, /data-testid="central-avatar"[^>]*aria-label="Equipe da Viva"/);
  // As cores do mockup: a pílula âmbar e o avatar verde-escuro.
  assert.match(cabecalho, /data-testid="central-pilula"[^>]*class="[^"]*bg-\[#fdf3d8\][^"]*text-\[#7a5b12\]/);
  assert.match(cabecalho, /data-testid="central-avatar"[^>]*class="[^"]*bg-\[#0b5136\]/);
});

test("nada da casca do admin: sem barra lateral, sem hambúrguer, sem 'Equipe ▾' e sem 'Voltar ao site'", () => {
  assert.doesNotMatch(html, /<aside|barra-lateral|admin-abrir-menu|Abrir menu|menu-cascata/);
  assert.doesNotMatch(html, /Voltar ao site|admin-nav-celular/);
  assert.doesNotMatch(html, />Equipe</);
});

test("o '← Voltar' na tela, antes do conteúdo, leva ao início da Central", () => {
  const main = html.slice(html.indexOf("<main"));
  assert.match(main, /^<main[^>]*id="conteudo"/);
  const voltar = main.indexOf('data-testid="central-voltar"');
  const titulo = main.indexOf("<h1>Registo de acções</h1>");
  assert.ok(voltar > 0 && titulo > voltar, "o voltar vem antes do conteúdo da tela");
  assert.match(main, /<a href="\/admin"[^>]*data-testid="central-voltar"[^>]*><span aria-hidden="true">←<\/span> Voltar<\/a>/);
});
