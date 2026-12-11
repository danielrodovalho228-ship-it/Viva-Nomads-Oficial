import { test, expect } from "@playwright/test";
import sharp from "sharp";
import { readFileSync } from "node:fs";
import { PASTA_CAPTURAS, capturasDoPrototipo } from "../../../src/lib/prototipos/menu-unico/fixtures";
import { TOLERANCIA_FIDELIDADE, diferencaDePixels } from "../../../src/lib/cadastro-v2/fidelidade";

/*
  t2401 — E1427 (menu único) @E1427: a rota do protótipo comparada com as capturas de referência (docs/capturas/
  e1427-menu-unico, as 20 da t2400), na tela, a 390 e 1280, menu fechado e aberto. Diferença tolerada: 0,5% (a mesma
  conta da trava de fidelidade do cadastro e da F1). O texto visível, EXATO (o .txt da t2400): uma palavra trocada mexe
  em menos de 0,5% dos píxeis e passaria só pela imagem. Na construção (16/12), a casca real compara-se com estas capturas.
  Não pede login (a rota do laboratório é pública fora da produção).
*/
test.use({ storageState: { cookies: [], origins: [] } });

async function rgba(png: Buffer | string) {
  const { data, info } = await sharp(png).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  return { data: new Uint8Array(data), largura: info.width, altura: info.height };
}

test.describe("t2401 — o protótipo do menu único × as capturas de referência (20, 0,5%) @E1427", () => {
  for (const c of capturasDoPrototipo()) {
    test(`protótipo: ${c.arquivo}`, async ({ page }) => {
      await page.setViewportSize({ width: c.largura, height: c.altura });
      await page.goto(c.rota);
      await expect(page.getByTestId("mu-casca")).toBeVisible({ timeout: 30_000 });
      if (c.estado === "aberto") await expect(page.getByTestId("mu-painel")).toBeVisible();
      await page.evaluate(() => document.fonts.ready);
      await page.addStyleTag({ content: "nextjs-portal{display:none !important}" });
      expect(await page.locator("body").innerText(), `${c.arquivo}: o texto visível é o da captura de referência`).toBe(
        readFileSync(`${PASTA_CAPTURAS}/${c.arquivo.replace(/\.png$/, ".txt")}`, "utf8"),
      );
      const real = await rgba(await page.screenshot({ animations: "disabled" }));
      const base = await rgba(`${PASTA_CAPTURAS}/${c.arquivo}`);
      expect(`${real.largura}×${real.altura}`, "o tamanho é o da captura de referência").toBe(`${base.largura}×${base.altura}`);
      const d = diferencaDePixels(real.data, base.data, real.largura, real.altura);
      test.info().annotations.push({ type: "protótipo", description: `${c.arquivo}: ${(d.fracao * 100).toFixed(3)}% (${d.diferentes} de ${d.comparados})` });
      expect(d.fracao, `${c.arquivo}: ${(d.fracao * 100).toFixed(3)}% diferente`).toBeLessThanOrEqual(TOLERANCIA_FIDELIDADE);
    });
  }
});
