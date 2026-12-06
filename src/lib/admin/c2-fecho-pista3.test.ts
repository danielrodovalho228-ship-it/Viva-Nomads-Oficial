/*
  C2 — fecho da Pista 3 (mordida do PR 4331, mutante X3): uma cópia local de tempoNaFilaCentral na página (a conta
  direta sob o mesmo nome) passava a trava do PR e voltava a mostrar "há ~20.000 dias". A página tem de usar a função do
  módulo, sem definição local e sem a conta direta com qualquer nome de variável.
  Roda: node --test src/lib/admin/c2-fecho-pista3.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const pagina = readFileSync(new URL("../../app/(dashboard)/admin/pendencias/page.tsx", import.meta.url), "utf8");

test("C2 fecho (X3): tempoNaFilaCentral vem de decisoes-admin, sem cópia local e sem a conta direta", () => {
  assert.match(pagina, /import \{[^}]*\btempoNaFilaCentral\b[^}]*\} from "@\/lib\/admin\/decisoes-admin";/);
  assert.equal(pagina.split("tempoNaFilaCentral =").length - 1, 0);
  assert.equal(pagina.split("function tempoNaFilaCentral").length - 1, 0);
  assert.doesNotMatch(pagina, /haQuantoTempo\(idadeHoras\(/, "nenhuma conta direta da idade na Central");
});
