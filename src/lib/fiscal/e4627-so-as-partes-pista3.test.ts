/*
  Pista 3 — mordida do #4627 (E1460 fatia 5: só as duas partes abrem o documento). Os mutantes que S1–S4 deixavam vivos:
   P3-P1 sem sessão é sempre "não", também quando a linha não tem as partes gravadas (null === null não abre);
   P3-P2 a ligação ao PDF é a de 60 s que a fatia decidiu (S3 aceitava até 120 s).
  Roda: node --test src/lib/fiscal/e4627-so-as-partes-pista3.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { SEGUNDOS_LINK_DOCUMENTO, souParteDoDocumento } from "./acesso-documento.ts";

test("P3-P1 sem sessão nunca abre, nem numa linha sem partes gravadas", () => {
  for (const userId of [null, undefined, ""]) {
    assert.equal(souParteDoDocumento({ owner_id: null, tenant_id: null }, userId), false, String(userId));
    assert.equal(souParteDoDocumento({}, userId), false, String(userId));
    assert.equal(souParteDoDocumento({ owner_id: "", tenant_id: "" }, userId), false, String(userId));
  }
});

test("P3-P2 a ligação assinada vive 60 s", () => {
  assert.equal(SEGUNDOS_LINK_DOCUMENTO, 60);
});
