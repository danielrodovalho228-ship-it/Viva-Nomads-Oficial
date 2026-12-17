import { expect, type Page } from "@playwright/test";

/**
 * E1405 (achado do Daniel no uso real, 11/12): no celular, a pílula flutuante "Mapa | N imóveis" não fica por cima do
 * primeiro cartão. Enquanto o cruza, está invisível, sem toque e fora da leitura (data-escondida="1"); volta assim que o
 * cartão passa. Quem quer a pílula à vista rola, como a pessoa rolaria, até o primeiro cartão passar por cima dela, e
 * espera data-escondida="0". Sem a pílula (busca sem imóveis), não faz nada.
 */
export async function pilulaMapaAVista(page: Page): Promise<void> {
  const pilula = page.getByTestId("pilula-mapa-flutuante").first();
  if ((await pilula.count()) === 0) return;
  await page.evaluate(() => {
    const p = document.querySelector('[data-testid="pilula-mapa-flutuante"]');
    const c = document.querySelector('[data-testid="card-resultado"]');
    if (!p || !c) return;
    const rp = p.getBoundingClientRect();
    const rc = c.getBoundingClientRect();
    // Só rola se o cartão cruza a pílula: o fundo do cartão sobe até 8 px acima do topo dela.
    if (rc.bottom > rp.top && rc.top < rp.bottom) window.scrollBy({ top: rc.bottom - rp.top + 8, behavior: "instant" });
  });
  await expect(pilula).toHaveAttribute("data-escondida", "0", { timeout: 10_000 });
}
