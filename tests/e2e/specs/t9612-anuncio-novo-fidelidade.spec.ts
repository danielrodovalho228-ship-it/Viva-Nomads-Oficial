import { test, expect, type Page } from "@playwright/test";
import { readFileSync, writeFileSync } from "node:fs";
import sharp from "sharp";
import { TOLERANCIA_FIDELIDADE, diferencaDePixels, type ZonaTapada } from "../../../src/lib/cadastro-v2/fidelidade";

/*
  t9612: página nova do anúncio × o mockup pagina-anuncio-ube003-completa (17/12, ramo mockups, 61b432542), a 390 e a
  1280, com tolerância de 0,5%. Segue o método da tela 6 do check-in (t2487). A rota do laboratório
  /laboratorio/prototipos/anuncio/<largura> mostra o componente REAL (AnuncioNovo), com os dados do exemplo UBE-003, na
  moldura do mockup. O quadro é comparado com as capturas de referência em docs/capturas/anuncio-novo (ver o LEIA-ME),
  das quais saíram as etiquetas e os contornos "melhoria".
  Zonas tapadas: as da moldura do telefone (a barra de estado e os cantos redondos, resposta do coordenador à dúvida 4),
  lidas de referencia-<largura>.json; e as de dados e regras decididas, marcadas na página com data-fidelidade="tapar".
  Com GUARDAR_QUADRO_ANUNCIO_NOVO=1 (só no passo das linhas de base), guarda o quadro real em quadro-<largura>.png, para
  a comparação lado a lado.
  Não pede login.
*/
test.use({ storageState: { cookies: [], origins: [] } });

const PASTA = "docs/capturas/anuncio-novo";

async function rgba(png: Buffer | string) {
  const { data, info } = await sharp(png).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  return { data: new Uint8Array(data), largura: info.width, altura: info.height };
}

async function zonasTapadas(page: Page): Promise<ZonaTapada[]> {
  return page.evaluate(() => {
    const m = document.querySelector('[data-testid="anuncio-prototipo"]')!.getBoundingClientRect();
    const z = (r: DOMRect) => ({ x: Math.floor(r.x - m.x), y: Math.floor(r.y - m.y), largura: Math.ceil(r.width) + 1, altura: Math.ceil(r.height) + 1 });
    return [...document.querySelectorAll('[data-testid="anuncio-prototipo"] [data-fidelidade="tapar"]')].map((e) => z(e.getBoundingClientRect()));
  });
}

test.describe("t9612: página nova do anúncio × o mockup de 17/12, a 390 e 1280 (0,5%)", () => {
  for (const largura of [390, 1280]) {
    test(`anúncio a ${largura}`, async ({ page }) => {
      await page.setViewportSize({ width: largura, height: 1000 });
      await page.goto(`/laboratorio/prototipos/anuncio/${largura}`);
      const quadro = page.getByTestId("anuncio-prototipo");
      await expect(quadro).toBeVisible({ timeout: 30_000 });
      await page.evaluate(() => document.fonts.ready);
      await page.addStyleTag({ content: "nextjs-portal{display:none !important}" });

      // A barra de baixo é sticky: com um ecrã mais baixo que o quadro, a captura apanha-a a meio. Com o ecrã da altura do
      // quadro, fica no fim, como no mockup (onde o ecrã juntado mostra a barra uma vez, no fim).
      const altura = await quadro.evaluate((e) => Math.ceil(e.getBoundingClientRect().height));
      await page.setViewportSize({ width: largura, height: altura + 40 });
      const captura = await quadro.screenshot({ animations: "disabled" });
      // Guardado antes de qualquer verificação, para a comparação lado a lado mesmo quando o tamanho ainda difere.
      if (process.env.GUARDAR_QUADRO_ANUNCIO_NOVO === "1") writeFileSync(`${PASTA}/quadro-${largura}.png`, captura);
      const real = await rgba(captura);
      const base = await rgba(`${PASTA}/referencia-${largura}.png`);
      expect(`${real.largura}×${real.altura}`, "o tamanho do quadro é o da captura do mockup").toBe(`${base.largura}×${base.altura}`);
      const moldura: ZonaTapada[] = JSON.parse(readFileSync(`${PASTA}/referencia-${largura}.json`, "utf8")).zonasDaMoldura.map(
        ({ x, y, largura: l, altura }: ZonaTapada & { nome: string }) => ({ x, y, largura: l, altura }),
      );
      const d = diferencaDePixels(real.data, base.data, real.largura, real.altura, [...moldura, ...(await zonasTapadas(page))]);
      test.info().annotations.push({ type: "fidelidade", description: `${largura}: ${(d.fracao * 100).toFixed(3)}% (${d.diferentes} de ${d.comparados})` });
      expect(d.fracao, `${largura}: ${(d.fracao * 100).toFixed(3)}% diferente`).toBeLessThanOrEqual(TOLERANCIA_FIDELIDADE);
    });
  }
});
