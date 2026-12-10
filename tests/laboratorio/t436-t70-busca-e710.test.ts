import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

// E744: t436/t70 acompanham o layout atual da busca (E1390: barra e linha de controles; E659: margem de 24 px).
const barra = readFileSync("src/components/busca/barra-pilulas.tsx", "utf8");
const t436 = readFileSync("tests/e2e/specs/t436-busca-clean-e82.spec.ts", "utf8");
const t70 = readFileSync("tests/e2e/specs/t70-busca-split.spec.ts", "utf8");

// Asserção alterada (E1390, 10/12): a barra única e a linha de controles no lugar dos dois grupos de pílulas do E710.
test("t436 lê a barra e a linha de controles, na ordem do documento", () => {
  assert.match(barra, /data-testid="linha-pilulas"/);
  assert.match(barra, /data-testid="barra-busca"/);
  assert.match(barra, /data-testid="linha-controles"/);
  assert.doesNotMatch(t436, /:scope > \[data-testid\]/);
  const ordem = JSON.parse(t436.match(/const ORDEM = (\[[^\]]*\])/)![1]) as string[];
  let ultimo = -1;
  for (const id of ordem) {
    const i = id === "salvar-busca" ? barra.indexOf("<SalvarBusca redondo") : barra.indexOf(`data-testid="${id}"`);
    assert.ok(i > ultimo, `${id} fora de ordem no código da barra`);
    ultimo = i;
  }
});
test("t70 segue a spec (decisão do chat principal): proporções, margens do E659 e destaque, sem afrouxar", () => {
  const t70 = readFileSync("tests/e2e/specs/t70-busca-split.spec.ts", "utf8");
  assert.match(t70, /toBeGreaterThanOrEqual\(0\.53\)/);
  assert.match(t70, /toBeGreaterThanOrEqual\(0\.4\)/);
  assert.match(t70, /\.toBe\(1440 - 24\)/);
  assert.match(readFileSync("src/app/(public)/buscar/search-client.tsx", "utf8"), /lg:w-\[58%\]/);
});
