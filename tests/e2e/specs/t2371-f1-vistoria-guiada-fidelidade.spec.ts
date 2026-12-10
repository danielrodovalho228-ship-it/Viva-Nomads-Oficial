import { test, expect } from "@playwright/test";
import sharp from "sharp";
import { readFileSync } from "node:fs";
import { PASTA_CAPTURAS, capturasDoPrototipo } from "../../../src/lib/prototipos/vistoria-guiada/fixtures";
import { TOLERANCIA_FIDELIDADE, diferencaDePixels } from "../../../src/lib/cadastro-v2/fidelidade";

/*
  t2371 — F1 (vistoria guiada): a rota do protótipo comparada com as capturas de referência (docs/capturas/
  f1-vistoria-guiada, as 16 da t2370), página inteira, em cada tela e largura. Diferença tolerada: 0,5% (a mesma conta
  da trava de fidelidade do cadastro, src/lib/cadastro-v2/fidelidade.ts). O texto visível da página, EXATO (o .txt da
  t2370): uma palavra trocada mexe em menos de 0,5% dos píxeis e passaria só pela imagem.
  Quando o Code 4 construir a F1, a tela real compara-se com estas mesmas capturas.
  Não pede login (a rota do laboratório é pública fora da produção).
*/
test.use({ storageState: { cookies: [], origins: [] } });

async function rgba(png: Buffer | string) {
  const { data, info } = await sharp(png).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  return { data: new Uint8Array(data), largura: info.width, altura: info.height };
}

test.describe("t2371 — o protótipo da vistoria guiada × as capturas de referência (16, página inteira, 0,5%)", () => {
  for (const c of capturasDoPrototipo()) {
    test(`protótipo: ${c.arquivo}`, async ({ page }) => {
      await page.clock.setFixedTime(new Date("2026-12-10T12:00:00-03:00"));
      await page.setViewportSize({ width: c.largura, height: c.altura });
      await page.goto(c.rota);
      await expect(page.getByTestId("vg-conteudo")).toHaveAttribute("data-tela", String(c.n), { timeout: 30_000 });
      await page.evaluate(() => document.fonts.ready);
      await page.waitForFunction(() => [...document.images].every((i) => i.complete && i.naturalWidth > 0));
      await page.addStyleTag({ content: "nextjs-portal{display:none !important}" });
      expect(await page.locator("body").innerText(), `${c.arquivo}: o texto visível é o da captura de referência`).toBe(
        readFileSync(`${PASTA_CAPTURAS}/${c.arquivo.replace(/\.png$/, ".txt")}`, "utf8"),
      );
      const real = await rgba(await page.screenshot({ fullPage: true, animations: "disabled" }));
      const base = await rgba(`${PASTA_CAPTURAS}/${c.arquivo}`);
      expect(`${real.largura}×${real.altura}`, "o tamanho da página é o da captura de referência").toBe(`${base.largura}×${base.altura}`);
      const d = diferencaDePixels(real.data, base.data, real.largura, real.altura);
      test.info().annotations.push({ type: "protótipo", description: `${c.arquivo}: ${(d.fracao * 100).toFixed(3)}% (${d.diferentes} de ${d.comparados})` });
      expect(d.fracao, `${c.arquivo}: ${(d.fracao * 100).toFixed(3)}% diferente`).toBeLessThanOrEqual(TOLERANCIA_FIDELIDADE);
    });
  }
});
