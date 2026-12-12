/*
  Pista 3 (#4575): as bordas da marca do app piloto no User-Agent. A marca tem de ser um nome inteiro
  ("VivaNomadsApp/<versão> (expo; piloto)"), com espaço ou início antes, espaço ou fim depois, e a versão sem espaços.
  Roda: node --test src/lib/vistoria-guiada/e2410-marca-piloto-pista3.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { appPiloto } from "./ponte-app.ts";

const BASE = "Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/131 Mobile Safari/537.36";

test("P3-M1 a marca colada a outro nome não conta (borda da esquerda)", () => {
  assert.equal(appPiloto({ userAgent: `${BASE} FalsoVivaNomadsApp/1.4.0 (expo; piloto)`, app: undefined }), false);
  assert.equal(appPiloto({ userAgent: `${BASE}/VivaNomadsApp/1.4.0 (expo; piloto)`, app: undefined }), false);
});

test("P3-M2 a marca seguida de mais texto colado não conta (borda da direita)", () => {
  assert.equal(appPiloto({ userAgent: `${BASE} VivaNomadsApp/1.4.0 (expo; piloto)x`, app: undefined }), false);
  assert.equal(appPiloto({ userAgent: `${BASE} VivaNomadsApp/1.4.0 (expo; piloto)/2`, app: undefined }), false);
});

test("P3-M3 o app de produção seguido de outro nome com '(expo; piloto)' não é piloto (a versão não tem espaços)", () => {
  assert.equal(appPiloto({ userAgent: `${BASE} VivaNomadsApp/1.4.0 (expo) Outro/1.0 (expo; piloto)`, app: undefined }), false);
  assert.equal(appPiloto({ userAgent: `${BASE} VivaNomadsApp/1.4.0 x (expo; piloto)`, app: undefined }), false);
});

test("P3-M4 as formas boas, no início, no meio e no fim, continuam a contar", () => {
  assert.equal(appPiloto({ userAgent: "VivaNomadsApp/1.4.0 (expo; piloto)", app: undefined }), true);
  assert.equal(appPiloto({ userAgent: `${BASE} VivaNomadsApp/1.4.0 (expo; piloto)`, app: undefined }), true);
  assert.equal(appPiloto({ userAgent: `${BASE} VivaNomadsApp/1.4.0 (expo; piloto) Extra/2`, app: undefined }), true);
});
