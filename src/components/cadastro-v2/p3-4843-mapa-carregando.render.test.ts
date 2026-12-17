/*
  Pista 3 (mordida do #4843, 17/12): no passo 3, `mapa` chega à caixa v2-mapa assim que há rua, cidade e pino, mas o
  MapaMarcarPonto vem por next/dynamic (ssr:false) e, enquanto o pedaço do Leaflet carrega, desenha nada. Nessa janela a
  caixa ficava sem o pino (svg), sem o aviso do mapa e sem o estado declarado: a varredura lia "área de foto vazia" (a
  intermitência do t621). Com `loading`, o dynamic desenha o mesmo pino que a caixa já mostrava (sem texto novo, sem mudar
  o desenho aprovado).
  Roda: node --test --experimental-strip-types src/components/cadastro-v2/p3-4843-mapa-carregando.render.test.ts
*/
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { register } from "node:module";
import { test } from "node:test";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { fonteSemComentarios } from "../../lib/fonte-sem-comentarios.ts";

register("./render-harness/loader.mjs", import.meta.url);

const mod = await import("./etapa-endereco.tsx");
const { ENDERECO } = await import("../../lib/prototipos/cadastro/textos.ts");

const vazios = { busca: "", cep: "", rua: "Rua A", numero: "", complemento: "", bairro: "", cidade: "Uberlândia", estado: "MG" };
const caixa = (html: string) => {
  const i = html.indexOf('data-testid="v2-mapa"');
  assert.ok(i > 0, "a caixa v2-mapa existe");
  return html.slice(i, html.indexOf(ENDERECO.pino, i));
};
const temMidiaOuEstado = (c: string) => /<svg/.test(c) || /role="status"[^>]*>[^<]+</.test(c);

test("P3-4843-1: com o mapa ainda a carregar (o dynamic desenha o seu loading), a caixa tem o pino", () => {
  const Carregando = (mod as Record<string, unknown>).MapaCarregando as (() => unknown) | undefined;
  assert.equal(typeof Carregando, "function", "etapa-endereco exporta o MapaCarregando (o loading do dynamic)");
  const html = renderToStaticMarkup(h(mod.EnderecoVista, { valores: vazios, comPino: true, mapa: h(Carregando as () => null) }));
  assert.ok(temMidiaOuEstado(caixa(html)), "a caixa não fica vazia enquanto o mapa carrega");
});

test("P3-4843-2: o dynamic do passo 3 usa o MapaCarregando como loading", () => {
  const f = fonteSemComentarios(readFileSync("src/app/(dashboard)/dashboard/imoveis/novo/etapa-onde-fica.tsx", "utf8"));
  assert.match(f, /const MapaMarcarPonto = dynamic\(\(\) => import\("@\/components\/anuncio\/mapa-marcar-ponto"\), \{ ssr: false, loading: \(\) => <MapaCarregando \/> \}\);/);
});

test("P3-4843-0 (a prova da janela): um mapa que ainda não desenhou nada deixa a caixa sem mídia nem estado", () => {
  const html = renderToStaticMarkup(h(mod.EnderecoVista, { valores: vazios, comPino: true, mapa: h(() => null) }));
  assert.ok(!temMidiaOuEstado(caixa(html)), "sem loading, a janela existe: por isso o dynamic precisa do seu loading");
});
