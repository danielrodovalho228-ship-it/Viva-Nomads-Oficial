/*
  Pedido pendurado na página inicial (diagnóstico da Pista 3, 12/12). Os links "Publicar pedido" da página inicial (o do
  herói, no topo, e o do rodapé) eram pré-carregados. Desde o E1391 D4 (PR #4529), com sessão, o proxy responde a
  /pedidos/novo com um redirecionamento para /dashboard/pedidos/novo, e o pré-carregamento desse redirecionamento
  ficava pendurado na Vercel. Cada visita com sessão deixava um pedido aberto, e a E2E da prévia (t2 B3,
  goto("/home", networkidle)) esgotava os 45 s.
  A cura: o link para /pedidos/novo não pré-carrega (prefetch={false}: nem ao entrar na tela nem ao passar o rato). O
  clique real continua a passar pelo proxy e vai para o painel, como hoje. A regra mora ao lado da D4
  (prefetchDoLink, em lib/auth/pedido-novo-no-painel.ts).
  Roda: node --test --experimental-strip-types src/components/layout/pedido-pendurado-na-home.render.test.ts
*/
import { register } from "node:module";
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

register("./pedido-pendurado-harness/loader.mjs", import.meta.url);

const { createElement } = await import("react");
const { renderToStaticMarkup } = await import("react-dom/server");
const { prefetchDoLink, pedidoNovoNoPainel } = await import("../../lib/auth/pedido-novo-no-painel.ts");

test("PP-1: a regra: o destino que o proxy redireciona com sessão não pré-carrega; os outros ficam no padrão", () => {
  for (const href of ["/pedidos/novo", "/pedidos/novo?cidade=Uberl%C3%A2ndia", "/pedidos/novo?editar=abc", "/pedidos/novo#topo"]) {
    assert.equal(prefetchDoLink(href), false, href);
  }
  for (const href of ["/buscar", "/pedidos", "/dashboard/pedidos/novo", "/pedidos/novo/x", "/como-funciona", "https://exemplo.com/pedidos/novo"]) {
    assert.equal(prefetchDoLink(href), undefined, href);
  }
});

test("PP-2: a regra segue a D4: todo endereço que o proxy redireciona com sessão é um que não pré-carrega", () => {
  for (const href of ["/pedidos/novo", "/pedidos/novo?editar=1", "/buscar", "/pedidos", "/dashboard/pedidos/novo"]) {
    const [caminho, busca = ""] = href.split("?");
    const redireciona = pedidoNovoNoPainel(caminho, busca ? `?${busca}` : "", true) !== null;
    assert.equal(prefetchDoLink(href) === false, redireciona, href);
  }
});

test("PP-3: o rodapé REAL: 'Publicar pedido' sai sem pré-carregamento; os outros links não mudam", async () => {
  const { Footer } = await import("./footer.tsx");
  const html = renderToStaticMarkup(createElement(Footer));
  const ancoras = [...html.matchAll(/<a href="([^"]*)" data-prefetch="([^"]*)"/g)].map((m) => ({ href: m[1], prefetch: m[2] }));
  const pedido = ancoras.filter((a) => a.href.startsWith("/pedidos/novo"));
  assert.equal(pedido.length, 1, JSON.stringify(ancoras));
  assert.equal(pedido[0].prefetch, "false");
  const outros = ancoras.filter((a) => !a.href.startsWith("/pedidos/novo"));
  assert.ok(outros.length > 5, `outros links: ${outros.length}`);
  for (const a of outros) assert.equal(a.prefetch, "undefined", a.href);
});

test("PP-4: a página inicial: todo Link para /pedidos/novo usa a regra (o do herói, no topo)", () => {
  const src = readFileSync(new URL("../../app/(public)/page.tsx", import.meta.url), "utf8");
  const links = [...src.matchAll(/<Link\b[^>]*href="\/pedidos\/novo[^"]*"[^>]*>/g)].map((m) => m[0]);
  assert.ok(links.length >= 1, "o link do herói existe");
  for (const l of links) assert.match(l, /prefetch=\{prefetchDoLink\("\/pedidos\/novo[^"]*"\)\}/, l);
  assert.match(src, /import \{ prefetchDoLink \} from "@\/lib\/auth\/pedido-novo-no-painel"/);
});
