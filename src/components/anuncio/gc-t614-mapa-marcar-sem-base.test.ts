/*
  Grupo C do laboratório (t614 e t621, coordenador 16/12): no passo 3 do cadastro, com o endereço preenchido, a caixa do
  mapa (16:9) recebe o MapaMarcarPonto. Sem a chave da CARTO (o laboratório é construído sem ela, de propósito, t258) o
  Leaflet não tem mapa-base: a caixa ficava cinzenta e calada, só com o pontinho do pino, e a varredura via "área de foto
  vazia". O protótipo (passo-03-meio-*.png) não desenha esse estado; o código segue o E419/E1354 da página do imóvel: um
  aviso de estado DECLARADO (role="status", com texto) diz que o mapa não carregou. Não tapa o toque (pointer-events-none)
  nem os controlos do Leaflet, e com a chave não aparece. Nada de exceção por nome na varredura (ORDEM-DUET-2136).
  Roda: node --test --experimental-strip-types src/components/anuncio/gc-t614-mapa-marcar-sem-base.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fonteSemComentarios } from "../../lib/fonte-sem-comentarios.ts";

const f = fonteSemComentarios(readFileSync("src/components/anuncio/mapa-marcar-ponto.tsx", "utf8"));
const base = readFileSync("src/lib/mapa-base.ts", "utf8");

test("GC-T614-1: sem a chave, o mapa de marcar o ponto mostra o aviso de estado declarado, com o texto do E419", () => {
  assert.match(base, /export const TEXTO_MAPA_SEM_BASE = "Não foi possível carregar o mapa agora\.";/);
  assert.match(f, /\{!TILES_CARTO && \(\s*<p role="status" data-testid="mapa-marcar-sem-base"[^>]*>\s*\{TEXTO_MAPA_SEM_BASE\}\s*<\/p>\s*\)\}/);
});

test("GC-T614-2: o aviso não tapa o toque nem os controlos, fica ao centro da caixa (a frase do pino mora em baixo e o zoom em cima) e acima das camadas do Leaflet", () => {
  const aviso = f.match(/<p role="status" data-testid="mapa-marcar-sem-base" className="([^"]+)"/)?.[1] ?? "";
  for (const c of ["pointer-events-none", "absolute", "z-[500]", "top-1/2", "-translate-y-1/2"]) assert.ok(aviso.split(" ").includes(c), `classe ${c}`);
  // O Leaflet continua a nascer no mesmo nó (o testid do quadro não muda); o aviso é irmão dele, num contentor relative.
  assert.match(f, /<div className=\{cn\("relative", className\)\}>\s*<div ref=\{caixa\} className=\{cn\("h-full w-full", className\)\} data-testid=\{testid\}/);
});
