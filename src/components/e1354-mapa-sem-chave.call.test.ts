/*
  E1354 (ORDEM-DUET-2031): sem a chave da CARTO, o mapa do anúncio não cria o mapa Leaflet — fica só o aviso.
  A Pista 3 achou a causa da T249 intermitente: o laboratório é construído sem a chave, de propósito; a página desenhava
  o Leaflet e o aviso "Não foi possível carregar o mapa agora" tapava os controlos do próprio Leaflet (zoom, atribuição).
  Com a chave, nada muda.
  Prova de EXECUÇÃO do property-map.tsx real (e1354-harness/montar.mjs): o Leaflet é um espião que conta cada L.map, e
  os ganchos do React correm os efeitos já. Cada caso corre num processo próprio, porque a chave é lida no import.
   • M1 sem chave: nenhum L.map, nenhuma camada, o aviso (data-testid mapa-indisponivel) e o quadro "sem-chave"; o aviso
     discreto na consola continua.
   • M2 com chave: um L.map com a camada da CARTO, sem o aviso, quadro "carto".
  Roda: node --test src/components/e1354-mapa-sem-chave.call.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";

type Montagem = { mapas: number; camadas: string[]; mapbox: number; avisos: string[]; quadro: string[]; indisponivel: number };

function montar(chaveCarto: string | null): Montagem {
  const env: Record<string, string> = { PATH: process.env.PATH ?? "" };
  if (chaveCarto) env.NEXT_PUBLIC_CARTO_API_KEY = chaveCarto;
  const r = spawnSync(process.execPath, ["--no-warnings", "src/components/e1354-harness/montar.mjs"], { env: env as unknown as NodeJS.ProcessEnv, encoding: "utf8" });
  assert.equal(r.status, 0, r.stderr);
  return JSON.parse(r.stdout) as Montagem;
}

test("M1 sem a chave da CARTO: nenhum mapa Leaflet criado, só o aviso; o quadro diz sem-chave", () => {
  const m = montar(null);
  assert.equal(m.mapas, 0, "sem chave, o L.map não é criado");
  assert.deepEqual(m.camadas, []);
  assert.equal(m.mapbox, 0);
  assert.equal(m.indisponivel, 1, "o aviso do E419 aparece");
  assert.deepEqual(m.quadro, ["sem-chave"]);
  assert.equal(m.avisos.length, 1);
  assert.match(m.avisos[0], /NEXT_PUBLIC_CARTO_API_KEY ausente/);
});

test("M2 com a chave: nada muda — um L.map com a camada da CARTO, sem o aviso", () => {
  const m = montar("chave-falsa-do-teste");
  assert.equal(m.mapas, 1);
  assert.deepEqual(m.camadas, ["https://basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}.png?key=chave-falsa-do-teste"]);
  assert.equal(m.mapbox, 0);
  assert.equal(m.indisponivel, 0);
  assert.deepEqual(m.quadro, ["carto"]);
  assert.deepEqual(m.avisos, []);
});
