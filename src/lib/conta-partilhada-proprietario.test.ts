import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

// Trava do LC-3 (Pista 4, 15/12; diagnóstico 7751216726): a conta de teste `proprietario` é PARTILHADA por todas as specs
// da prévia. O t2513 trocava-a para morador e não a repunha: o Início do dono deixou de ter o `inicio-dono-principal`, e o
// t40 e o t8 ficaram vermelhos em todos os ramos, a `main` incluída. Toda spec com a sessão `proprietario` que troque o
// modo pelo menu (trocarPapelPeloMenu ou o seletor mu-seletor-*) repõe o modo proprietário num afterEach.
test("spec com a conta partilhada proprietario que troca o modo repõe-no num afterEach", () => {
  const dir = join(process.cwd(), "tests", "e2e", "specs");
  const semRepor: string[] = [];
  for (const nome of readdirSync(dir)) {
    if (!nome.endsWith(".ts")) continue;
    const fonte = readFileSync(join(dir, nome), "utf8");
    if (!fonte.includes('authFile("proprietario")')) continue;
    if (!/trocarPapelPeloMenu\(|mu-seletor-/.test(fonte)) continue;
    if (!/test\.afterEach\(\s*async\s*\(\s*\{\s*page\s*\}\s*\)\s*=>\s*\{\s*await reporModoProprietario\(page\);/.test(fonte)) semRepor.push(nome);
  }
  assert.deepEqual(semRepor, []);
});
