import { test, expect } from "@playwright/test";

/*
  T2363 — E1378 (coordenador, 10/12/2026): a definição da limpeza corrigida, à letra, e a linha da limpeza do anúncio.
  Visitante, 390 e 1280.
    • Central de Ajuda (/ajuda/proprietarios): "Quem cuida da limpeza do imóvel?" responde com a definição nova, inteira,
      e sem o acréscimo antigo ("nem inclui no preço");
    • anúncio de exemplo com pacote de limpeza (/imoveis/ube-002): nas regras da estadia, a linha começa "Limpeza durante
      a estadia, feita pelo proprietário — " e segue com a quantidade, o que inclui e o valor; a linha antiga
      ("Limpeza durante a estadia: …") não aparece;
    • sem rolagem lateral.
  A proposta e o resumo do contrato (que NÃO muda) ficam provados pela trava src/lib/e1365-limpeza-e-avaliador-textos.test.ts.
*/
const DEFINICAO =
  "A limpeza é do proprietário. Ele define se há limpeza de entrada e de saída ou durante a estadia, o que cada uma inclui e quanto custa: à parte ou já dentro do valor mensal. Tudo aparece no anúncio antes de você pedir para morar. A Viva não faz limpeza.";
const LINHA = "Limpeza durante a estadia, feita pelo proprietário — 2 limpezas por mês (pisos, banheiro e cozinha) — R$ 180,00 por mês";

test.use({ storageState: { cookies: [], origins: [] } });

for (const largura of [390, 1280] as const) {
  test(`${largura} px — a Ajuda responde com a definição nova`, async ({ page }) => {
    await page.setViewportSize({ width: largura, height: 900 });
    expect((await page.goto("/ajuda/proprietarios", { waitUntil: "networkidle" }))?.status()).toBe(200);
    const pergunta = page.getByText("Quem cuida da limpeza do imóvel?").first();
    await expect(pergunta).toBeVisible();
    await pergunta.click();
    await expect(page.getByText(DEFINICAO).first()).toBeVisible();
    await expect(page.getByText(/nem inclui no preço|não oferece limpeza/)).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(1);
    await page.screenshot({ path: `tests/laboratorio/saida/t2363-ajuda-${largura}.png` });
  });

  test(`${largura} px — no anúncio, a linha da limpeza começa "feita pelo proprietário"`, async ({ page }) => {
    await page.setViewportSize({ width: largura, height: 900 });
    expect((await page.goto("/imoveis/ube-002", { waitUntil: "networkidle" }))?.status()).toBe(200);
    const regras = page.locator("#regras-da-estadia");
    await regras.scrollIntoViewIfNeeded();
    await expect(regras.getByText(LINHA, { exact: true })).toBeVisible();
    await expect(page.getByText(/Limpeza durante a estadia:/)).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(1);
    await regras.screenshot({ path: `tests/laboratorio/saida/t2363-regras-${largura}.png` });
  });
}
