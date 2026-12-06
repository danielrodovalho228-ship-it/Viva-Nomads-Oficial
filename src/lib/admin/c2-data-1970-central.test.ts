import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { tempoNaFilaCentral } from "./decisoes-admin.ts";

/*
  C2: um contrato encerrado sem encerrado_em chega à Central com desde = 1970 (new Date(0)), e a linha dizia
  "Na fila há ~20.000 dias". Só a apresentação muda: sem data real, a linha mostra "—". A ordem da fila não muda.
*/
const AGORA = new Date("2026-12-03T12:00:00Z");

test("C2: desde em 1970 (sem encerrado_em) mostra —", () => {
  assert.equal(tempoNaFilaCentral(new Date(0).toISOString(), AGORA), "—");
});

test("C2: desde vazio ou inválido mostra —", () => {
  assert.equal(tempoNaFilaCentral("", AGORA), "—");
  assert.equal(tempoNaFilaCentral("não é data", AGORA), "—");
});

test("C2: desde real segue como hoje", () => {
  assert.equal(tempoNaFilaCentral("2026-12-03T07:00:00Z", AGORA), "há 5 h");
  assert.equal(tempoNaFilaCentral("2026-11-30T12:00:00Z", AGORA), "há 3 dias");
  assert.equal(tempoNaFilaCentral("2026-12-03T11:50:00Z", AGORA), "há menos de 1 h");
});

test("C2: a linha da Central usa tempoNaFilaCentral, não a conta direta", () => {
  const pagina = readFileSync(new URL("../../app/(dashboard)/admin/pendencias/page.tsx", import.meta.url), "utf8");
  assert.match(pagina, /Na fila \{tempoNaFilaCentral\(l\.desde, agora\)\}/);
  assert.doesNotMatch(pagina, /haQuantoTempo\(idadeHoras\(l\.desde/);
});
