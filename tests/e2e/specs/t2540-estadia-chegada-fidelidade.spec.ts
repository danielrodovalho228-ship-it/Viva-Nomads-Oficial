import { test, expect, type Page } from "@playwright/test";
import sharp from "sharp";
import { TOLERANCIA_FIDELIDADE, diferencaDePixels, type ZonaTapada } from "../../../src/lib/cadastro-v2/fidelidade";

/*
  t2540 — §29, fatia 1 ("A sua chegada"). A rota do laboratório (/laboratorio/prototipos/checkin/1) mostra o componente
  REAL da chegada (src/components/estadia/chegada-estadia.tsx) com os dados de ensaio (src/lib/estadia/tela1-ensaio.ts)
  e a moldura do mockup. É comparada com as capturas da tela 1 do mockup checkin-checkout-completo
  (docs/capturas/estadia-chegada, ver o LEIA-ME), a 390 e a 1280. Diferença tolerada: 0,5%.
  Zonas tapadas, que são dados e não forma: o contexto e o "Como entrar" (ver a t2541).
  Os textos fixos do mockup conferem-se um a um, exatos; os que a regra mudou, com o texto da casa.
  Não pede login (a rota do laboratório é pública fora da produção).
*/
test.use({ storageState: { cookies: [], origins: [] } });

const PASTA = "docs/capturas/estadia-chegada";

const TEXTOS_DO_MOCKUP = [
  "← Voltar",
  "A sua chegada",
  "Endereço completo",
  "Rua das Palmeiras, 1234 · Tibery, Uberlândia (MG)",
  "Waze",
  "Google Maps",
  "Como entrar",
  "Ao chegar",
  "Ir para a vistoria de entrada",
];

async function rgba(png: Buffer | string) {
  const { data, info } = await sharp(png).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  return { data: new Uint8Array(data), largura: info.width, altura: info.height };
}

async function zonasTapadas(page: Page): Promise<ZonaTapada[]> {
  return page.evaluate(() => {
    const m = document.querySelector('[data-testid="checkin-prototipo"]')!.getBoundingClientRect();
    const z = (r: DOMRect) => ({ x: Math.floor(r.x - m.x), y: Math.floor(r.y - m.y), largura: Math.ceil(r.width) + 1, altura: Math.ceil(r.height) + 1 });
    const q = (id: string) => document.querySelector(`[data-testid="${id}"]`)!.getBoundingClientRect();
    return [z(q("chegada-contexto")), z(q("chegada-como-entrar"))];
  });
}

test.describe("t2540 — §29 fatia 1, A sua chegada × o mockup, a 390 e 1280 (0,5%)", () => {
  for (const largura of [390, 1280]) {
    test(`chegada a ${largura}`, async ({ page }) => {
      await page.setViewportSize({ width: largura, height: 1000 });
      await page.goto("/laboratorio/prototipos/checkin/1");
      const quadro = page.getByTestId("checkin-prototipo");
      await expect(quadro).toHaveAttribute("data-tela", "1", { timeout: 30_000 });
      await page.evaluate(() => document.fonts.ready);
      await page.addStyleTag({ content: "nextjs-portal{display:none !important}" });

      const linhas = (await page.getByTestId("chegada").innerText()).split("\n").map((l) => l.trim()).filter(Boolean);
      expect(linhas.filter((l) => TEXTOS_DO_MOCKUP.includes(l)), "os textos fixos do mockup, exatos e pela ordem").toEqual(TEXTOS_DO_MOCKUP);
      await expect(page.getByTestId("chegada-endereco-nota")).toHaveText("O endereço exato só aparece depois que o contrato é assinado pelas duas partes. Antes, a página do anúncio mostra só a zona.");
      await expect(page.getByTestId("chegada-ao-chegar")).toHaveText("Faça a vistoria de entrada em até 48 horas. É ela que registra como o imóvel estava quando você entrou.");

      const real = await rgba(await quadro.screenshot({ animations: "disabled" }));
      const base = await rgba(`${PASTA}/chegada-${largura}.png`);
      expect(`${real.largura}×${real.altura}`, "o tamanho do quadro é o da captura do mockup").toBe(`${base.largura}×${base.altura}`);
      const d = diferencaDePixels(real.data, base.data, real.largura, real.altura, await zonasTapadas(page));
      test.info().annotations.push({ type: "fidelidade", description: `${largura}: ${(d.fracao * 100).toFixed(3)}% (${d.diferentes} de ${d.comparados})` });
      expect(d.fracao, `${largura}: ${(d.fracao * 100).toFixed(3)}% diferente`).toBeLessThanOrEqual(TOLERANCIA_FIDELIDADE);
    });
  }
});
