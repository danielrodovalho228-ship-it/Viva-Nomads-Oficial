import { test, expect, type Page } from "@playwright/test";
import sharp from "sharp";
import { TOLERANCIA_FIDELIDADE, diferencaDePixels, type ZonaTapada } from "../../../src/lib/cadastro-v2/fidelidade";

/*
  t2487 — Check-in, tela 6 (Acerto de saída) @E1387. A rota do laboratório (/laboratorio/prototipos/checkin/6) mostra o
  componente REAL do acerto (src/components/estadia/acerto-saida.tsx) com os dados de ensaio (src/lib/estadia/
  tela6-ensaio.ts) e a moldura do mockup. É comparada com as capturas da tela 6 do mockup checkin-checkout-completo
  (docs/capturas/checkin-tela6, ver o LEIA-ME), a 390 e a 1280. Diferença tolerada: 0,5%.
  Zonas tapadas, que são dados e não forma: a linha do contrato e a frase da devolução (ver a t2488).
  Os textos fixos do mockup conferem-se um a um, exatos.
  Não pede login (a rota do laboratório é pública fora da produção).
*/
test.use({ storageState: { cookies: [], origins: [] } });

const PASTA = "docs/capturas/checkin-tela6";

const TEXTOS_DO_MOCKUP = [
  "← Voltar",
  "Acerto de saída",
  "Vistoria de saída aceita pelos dois lados",
  "A conta da caução",
  "Caução da estadia",
  "R$ 4.100",
  "Pintura da parede da sala",
  "− R$ 350",
  "Com as fotos de entrada e de saída, na vistoria. Sem foto, não há desconto.",
  "Total a devolver",
  "R$ 3.750",
  "Devolução",
  "Termo de devolução",
  "O documento da devolução da caução, com as chaves registadas. Fica guardado nos documentos do contrato.",
  "Ver o termo (PDF) ›",
  "Avaliar a estadia",
  "Estadia encerrada · Caução devolvida: R$ 3.750",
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
    return [z(q("acerto-contexto")), z(q("acerto-devolucao-texto"))];
  });
}

test.describe("t2487 — tela 6 do check-in (Acerto de saída) × o mockup, a 390 e 1280 (0,5%) @E1387", () => {
  for (const largura of [390, 1280]) {
    test(`acerto a ${largura} @E1387`, async ({ page }) => {
      await page.setViewportSize({ width: largura, height: 1000 });
      await page.goto("/laboratorio/prototipos/checkin/6");
      const quadro = page.getByTestId("checkin-prototipo");
      await expect(quadro).toHaveAttribute("data-tela", "6", { timeout: 30_000 });
      await page.evaluate(() => document.fonts.ready);
      await page.addStyleTag({ content: "nextjs-portal{display:none !important}" });

      const linhas = (await page.getByTestId("acerto").innerText()).split("\n").map((l) => l.trim()).filter(Boolean);
      expect(linhas.filter((l) => TEXTOS_DO_MOCKUP.includes(l)), "os textos fixos do mockup, exatos e pela ordem").toEqual(TEXTOS_DO_MOCKUP);
      await expect(page.getByTestId("acerto-contexto")).toHaveText("Contrato VN-CT-00000000 · Estadia de 4 meses, encerrada em 10/04");
      await expect(page.getByTestId("acerto-devolucao-texto")).toHaveText("Devolução com descontos confirmada pelo morador. O proprietário devolve direto ao morador; a Viva só registra.");

      const real = await rgba(await quadro.screenshot({ animations: "disabled" }));
      const base = await rgba(`${PASTA}/tela6-${largura}.png`);
      expect(`${real.largura}×${real.altura}`, "o tamanho do quadro é o da captura do mockup").toBe(`${base.largura}×${base.altura}`);
      const d = diferencaDePixels(real.data, base.data, real.largura, real.altura, await zonasTapadas(page));
      test.info().annotations.push({ type: "fidelidade", description: `${largura}: ${(d.fracao * 100).toFixed(3)}% (${d.diferentes} de ${d.comparados})` });
      expect(d.fracao, `${largura}: ${(d.fracao * 100).toFixed(3)}% diferente`).toBeLessThanOrEqual(TOLERANCIA_FIDELIDADE);
    });
  }
});
