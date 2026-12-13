/*
  Pista 3 — mordida do E1454 (motivos da estadia no perfil). Fecha o sobrevivente A2: a gravação leva a lista inteira
  validada (até 3), não só o primeiro motivo.
  Roda: node --test src/lib/anuncio/e1454-pista3.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

test("P3-A2: salvarMotivosEstadia grava a lista validada inteira e o 1.º motivo na coluna antiga", () => {
  const a = readFileSync("src/lib/data/perfil-actions.ts", "utf8");
  const corpo = a.slice(a.indexOf("export async function salvarMotivosEstadia"));
  assert.match(corpo, /\.update\(\{\s*motivos_estadia: v\.motivos_estadia,\s*motivo_estadia: v\.motivo_estadia,/);
});
