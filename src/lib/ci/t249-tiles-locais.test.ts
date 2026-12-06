/*
  ORDEM-DUET-2030 — a T249 (varredura visual) não depende do provedor de tiles do mapa. No laboratório, os tiles da CARTO
  (rede externa) às vezes não chegam em 12 s; o mapa mostra então o estado de erro (E419) por cima do Leaflet e o critério
  "b-cobertura" reprova — falha do laboratório, não da tela (flaky com --fail-on-flaky-tests: corridas 47611759113,
  47610468604, 47601479207). A varredura mede o layout; a disponibilidade do mapa tem as suas specs (t258, E419).
  Trava: todo contexto da varredura serve os tiles da CARTO localmente ANTES de abrir a rota.
  Roda: node --test src/lib/ci/t249-tiles-locais.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const SPEC = readFileSync("tests/e2e/specs/t249-varredura-visual.spec.ts", "utf8");

test("T249: os tiles da CARTO são servidos localmente em todo contexto, antes de abrir a rota", () => {
  assert.match(SPEC, /async function tilesLocais\(ctx: BrowserContext\)/, "a função que serve os tiles localmente");
  assert.match(SPEC, /\{\n  if \(comTilesLocais\.has\(ctx\)\) return;\n  comTilesLocais\.add\(ctx\);\n  await ctx\.route\(/, "uma vez por contexto, e a rota é mesmo posta");
  assert.match(SPEC, /ctx\.route\(\/basemaps\\\.cartocdn\\\.com\\\/\/, \(r\) => r\.fulfill\(\{ status: 200, contentType: "image\/png", body: TILE_PNG \}\)\)/);
  const varre = SPEC.slice(SPEC.indexOf("test(`varre as telas a"), SPEC.indexOf("const abertura = await abrirRota(page, rota);"));
  assert.match(varre, /await tilesLocais\(page\.context\(\)\);/, "antes de abrirRota, no contexto da página (visitante ou conta)");
  assert.doesNotMatch(SPEC.slice(SPEC.indexOf("const abertura = await abrirRota(page, rota);")), /await tilesLocais\(/, "depois de abrir é tarde");
});

test("T249: o tile local é um PNG válido (Leaflet dispara tileload, não tileerror)", () => {
  const m = SPEC.match(/const TILE_PNG = Buffer\.from\("([A-Za-z0-9+/=]+)", "base64"\);/);
  assert.ok(m, "TILE_PNG em base64");
  const png = Buffer.from(m![1], "base64");
  assert.deepEqual([...png.subarray(0, 8)], [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], "assinatura PNG");
  assert.ok(png.includes(Buffer.from("IEND")), "PNG completo");
});
