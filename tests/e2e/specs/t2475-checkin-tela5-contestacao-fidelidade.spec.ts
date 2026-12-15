import { test, expect, type Page } from "@playwright/test";
import sharp from "sharp";
import { TOLERANCIA_FIDELIDADE, diferencaDePixels, type ZonaTapada } from "../../../src/lib/cadastro-v2/fidelidade";

/*
  t2475 — Check-in, tela 5 (Contestação) @E1387. A rota do laboratório (/laboratorio/prototipos/checkin/5) mostra o
  componente REAL da contestação (src/components/estadia/contestacao-item.tsx) com os dados de ensaio do mockup e a moldura
  dele. É comparada com as capturas da tela 5 do mockup checkin-checkout-completo (docs/capturas/checkin-tela5, ver o
  LEIA-ME), a 390 e a 1280. Diferença tolerada: 0,5%, a mesma conta das outras travas de fidelidade.
  Zonas tapadas, que são dados e não forma:
  - as duas fotos (o mockup usa fotos de exemplo; a tela usa as da vistoria);
  - a frase do item (a nota de quem registou, como foi escrita; o texto exato confere-se à parte);
  - o botão da câmara (a foto opcional de quem contesta, que o mockup não desenha);
  - no celular, o interior do campo do motivo. A casa põe os campos a 16 px abaixo de 768 px para o iPhone não dar zoom;
    o mockup tem 14 px. A borda e o tamanho do campo entram na conta.
  Os textos fixos do mockup conferem-se um a um, exatos.
  Não pede login (a rota do laboratório é pública fora da produção).
*/
test.use({ storageState: { cookies: [], origins: [] } });

const PASTA = "docs/capturas/checkin-tela5";

const TEXTOS_DO_MOCKUP = [
  "← Voltar",
  "Contestação",
  "Sala · Vistoria de saída · Casa 3 quartos, Tibery",
  "O item contestado",
  "Entrada",
  "Saída",
  "Motivo da contestação",
  "Se os dois lados não concordarem, a equipe da Viva decide o que fica tratado, com as fotos dos dois lados. A Viva não decide quem paga: isso segue o contrato e o acerto.",
  "Enviar contestação",
  "Depois de confirmar ou contestar, a vistoria não pode mais ser alterada.",
];

async function rgba(png: Buffer | string) {
  const { data, info } = await sharp(png).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  return { data: new Uint8Array(data), largura: info.width, altura: info.height };
}

async function zonasTapadas(page: Page): Promise<ZonaTapada[]> {
  return page.evaluate(() => {
    const m = document.querySelector('[data-testid="checkin-prototipo"]')!.getBoundingClientRect();
    const z = (r: DOMRect, d = 0) => ({ x: Math.floor(r.x - m.x) + d, y: Math.floor(r.y - m.y) + d, largura: Math.ceil(r.width) + 1 - 2 * d, altura: Math.ceil(r.height) + 1 - 2 * d });
    const q = (id: string) => document.querySelector(`[data-testid="${id}"]`)!;
    const zonas = [
      z(q("contestacao-foto-entrada").firstElementChild!.getBoundingClientRect()),
      z(q("contestacao-foto-saida").firstElementChild!.getBoundingClientRect()),
      z(q("contestacao-nota").getBoundingClientRect()),
      z(q("contestacao-anexar").getBoundingClientRect()),
    ];
    if (innerWidth < 769) zonas.push(z(q("contestacao-motivo").getBoundingClientRect(), 2));
    return zonas;
  });
}

test.describe("t2475 — tela 5 do check-in (Contestação) × o mockup, a 390 e 1280 (0,5%) @E1387", () => {
  for (const largura of [390, 1280]) {
    test(`contestação a ${largura} @E1387`, async ({ page }) => {
      await page.setViewportSize({ width: largura, height: 1000 });
      await page.goto("/laboratorio/prototipos/checkin/5");
      const quadro = page.getByTestId("checkin-prototipo");
      await expect(quadro).toHaveAttribute("data-tela", "5", { timeout: 30_000 });
      await page.evaluate(() => document.fonts.ready);
      await page.addStyleTag({ content: "nextjs-portal{display:none !important}" });

      // Os textos fixos do mockup, exatos e pela ordem.
      const linhas = (await page.getByTestId("contestacao").innerText()).split("\n").map((l) => l.trim()).filter(Boolean);
      const fixas = linhas.filter((l) => TEXTOS_DO_MOCKUP.includes(l));
      expect(fixas, "os textos fixos do mockup, exatos e pela ordem").toEqual(TEXTOS_DO_MOCKUP);
      // A frase do item: a nota de quem registou, tal como foi escrita.
      await expect(page.getByTestId("contestacao-nota")).toHaveText("Paulo registou: uma marca nova na parede da sala. Você pode aceitar ou contestar com o motivo.");
      await expect(page.getByTestId("contestacao-motivo")).toHaveAttribute("placeholder", "Ex.: A marca já estava na entrada, aparece na foto da vistoria.");

      const real = await rgba(await quadro.screenshot({ animations: "disabled" }));
      const base = await rgba(`${PASTA}/tela5-${largura}.png`);
      expect(`${real.largura}×${real.altura}`, "o tamanho do quadro é o da captura do mockup").toBe(`${base.largura}×${base.altura}`);
      const d = diferencaDePixels(real.data, base.data, real.largura, real.altura, await zonasTapadas(page));
      test.info().annotations.push({ type: "fidelidade", description: `${largura}: ${(d.fracao * 100).toFixed(3)}% (${d.diferentes} de ${d.comparados})` });
      expect(d.fracao, `${largura}: ${(d.fracao * 100).toFixed(3)}% diferente`).toBeLessThanOrEqual(TOLERANCIA_FIDELIDADE);
    });
  }
});
