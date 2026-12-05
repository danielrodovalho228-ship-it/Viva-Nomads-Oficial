import { test } from "@playwright/test";
import { readFileSync, existsSync } from "node:fs";

/* ENSAIO (nunca mergear) — ORDEM-DUET-1963: imprime no registo as imagens-base 12 /para-proprietarios refeitas pela t245. */
test("imprime as imagens-base 12 /para-proprietarios", () => {
  for (const n of ["12-para-proprietarios-390.png", "12-para-proprietarios-1280.png"]) {
    const p = `tests/e2e/visual/t245-visual-regressao.spec.ts/${n}`;
    if (!existsSync(p)) { console.log(`PNGFALTA|${n}`); continue; }
    const b64 = readFileSync(p).toString("base64");
    const k = 3000;
    for (let i = 0; i * k < b64.length; i++) console.log(`PNG|${n}|${i}|${b64.slice(i * k, (i + 1) * k)}`);
    console.log(`PNGFIM|${n}|${Math.ceil(b64.length / k)}`);
  }
});
