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
import { readFileSync } from "node:fs";

type Montagem = { mapas: number; camadas: string[]; mapbox: number; avisos: string[]; quadro: string[]; indisponivel: number };

function montar(chaveCarto: string | null, props?: object): Montagem {
  const env: Record<string, string> = { PATH: process.env.PATH ?? "" };
  if (chaveCarto) env.NEXT_PUBLIC_CARTO_API_KEY = chaveCarto;
  const r = spawnSync(process.execPath, ["--no-warnings", "src/components/e1354-harness/montar.mjs", ...(props ? [JSON.stringify(props)] : [])], { env: env as unknown as NodeJS.ProcessEnv, encoding: "utf8" });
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

/* ORDEM-DUET-2064 §2 — cura M3 + M4 da Pista 3. Os fugitivos N4 (sem a chave, a forma EXATA — a estadia com o endereço
   liberado e os destinos do admin — ainda criava o mapa) e N5 (a página do bairro, centro sem marcadores, também)
   passavam pelo M1/M2, que só montavam a forma aproximada do anúncio. As propriedades abaixo são as que as telas
   passam hoje; a trava F-forma confere que as telas continuam a passá-las assim. */
const LAT = -18.91;
const LNG = -48.26;
const FORMAS: Record<string, object> = {
  // local-estadia.tsx com o endereço liberado: approximate={!exato} = false.
  "estadia exata": { className: "aspect-[16/9] w-full", center: { lat: LAT, lng: LNG }, markers: [{ id: "estadia", lat: LAT, lng: LNG, kind: "property" }], approximate: false },
  // admin/destinos/forms.tsx: sem approximate, marcador do tipo workspace.
  "destinos do admin": { className: "aspect-[16/9] w-full", center: { lat: LAT, lng: LNG }, markers: [{ id: "destino", lat: LAT, lng: LNG, label: "Destino", kind: "workspace" }] },
  // cidades/bairro-pagina.tsx: centro do bairro, nenhum marcador, aproximada.
  bairro: { className: "mt-4 aspect-[16/10] w-full", center: { lat: LAT, lng: LNG }, markers: [], approximate: true },
};

for (const [nome, props] of Object.entries(FORMAS)) {
  test(`M3 sem a chave, forma ${nome}: nenhum mapa — só o aviso`, () => {
    const m = montar(null, props);
    assert.equal(m.mapas, 0, "sem chave, o L.map não é criado");
    assert.deepEqual(m.camadas, []);
    assert.equal(m.mapbox, 0);
    assert.equal(m.indisponivel, 1, "o aviso do E419 aparece");
    assert.deepEqual(m.quadro, ["sem-chave"]);
    assert.equal(m.avisos.length, 1);
    assert.match(m.avisos[0], /NEXT_PUBLIC_CARTO_API_KEY ausente/);
  });
  test(`M4 com a chave, forma ${nome}: o mapa é criado, com a camada da CARTO e sem o aviso`, () => {
    const m = montar("chave-falsa-do-teste", props);
    assert.equal(m.mapas, 1);
    assert.deepEqual(m.camadas, ["https://basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}.png?key=chave-falsa-do-teste"]);
    assert.equal(m.mapbox, 0);
    assert.equal(m.indisponivel, 0);
    assert.deepEqual(m.quadro, ["carto"]);
    assert.deepEqual(m.avisos, []);
  });
}

test("F-forma: as telas passam ao mapa as propriedades das formas de M3/M4", () => {
  const ler = (f: string) => readFileSync(f, "utf8");
  assert.match(ler("src/components/estadia/local-estadia.tsx"), /<PropertyMap [^>]*markers=\{\[marker\]\} approximate=\{!exato\} \/>/);
  assert.match(ler("src/app/(dashboard)/admin/destinos/forms.tsx"), /<PropertyMap [^>]*markers=\{\[\{ id: "destino", lat, lng, label: "Destino", kind: "workspace" \}\]\} \/>/);
  assert.match(ler("src/components/cidades/bairro-pagina.tsx"), /<PropertyMap [^>]*center=\{centro\} markers=\{\[\]\} approximate \/>/);
});
