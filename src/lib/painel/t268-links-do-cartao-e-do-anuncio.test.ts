/* Roda: node --test src/lib/painel/t268-links-do-cartao-e-do-anuncio.test.ts
   Trava da cadeia da t268 (Meus imóveis: links só para página que existe) no portão. A t268 é E2E só de laboratório;
   o levantamento de mutantes da cadeia (24, Gerente 14/12) deixou 4 vivos no portão:
     M04 o título do cartão vira texto no rascunho (o E510 quer link em todo estado);
     M11 o link de "Neste anúncio" perde o href da ação; M12 perde o testid da ação; M22 perde o rótulo da ação. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";

const ler = (p: string) => fonteSemComentarios(readFileSync(new URL(`../../app/(dashboard)/dashboard/imoveis/${p}`, import.meta.url), "utf8"));

test("t268: o título do cartão é texto só na demonstração; em todo estado real é o link para destinoDoCartao", () => {
  const c = ler("imoveis-client.tsx");
  const titulo = c.match(/\{([^{}]*)\? \(\s*<span className="mt-2 font-title[^"]*">\{tituloNaLista\(p\)\}<\/span>\s*\) : \(\s*<Link href=\{destino\}[^>]*data-testid="cartao-titulo-link">\s*\{tituloNaLista\(p\)\}\s*<\/Link>/);
  assert.ok(titulo, "o par texto (demonstração) | link (destinoDoCartao) do título existe");
  assert.equal(titulo[1].trim(), "demoItem", "a única condição para o título ser texto é a demonstração (nunca o estado)");
});

test("t268: em 'Neste anúncio', cada ação é um link com o href, o testid e o rótulo da própria ação", () => {
  const e = ler("[id]/editar/page.tsx");
  const nav = e.match(/<nav aria-label="Neste anúncio"[^>]*data-testid="neste-anuncio">[\s\S]*?<\/nav>/)?.[0] ?? "";
  assert.ok(nav, "o bloco 'Neste anúncio' existe");
  assert.match(
    nav,
    /acoesDoAnuncio\(\{ id, status: property\.status \}\)\.map\(\(a\) => \(\s*<li key=\{a\.id\}>\s*<Link href=\{a\.href\}[^>]*data-testid=\{a\.testid\}>\s*\{a\.rotulo\}\s*<\/Link>/,
    "Link href={a.href} … data-testid={a.testid} com {a.rotulo}",
  );
  assert.equal((nav.match(/<Link /g) ?? []).length, 1, "um só link no bloco: o da ação");
});
