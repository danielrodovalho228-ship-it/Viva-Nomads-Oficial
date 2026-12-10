import type { Page } from "@playwright/test";

/**
 * Abre o "Ver no tamanho real" do assistente (ORDEM-DUET-2251). A 390 px o link mora só dentro da folha do
 * "Ver prévia" (ee37763d7, 06/12: saiu o bloco "previa-tamanho-real-passo"), por isso abre a folha antes — como a
 * t474 (ORDEM-2165). Nas larguras de computador o link está na coluna da prévia.
 */
export async function abrirTamanhoReal(p: Page, largura: number): Promise<void> {
  if (largura === 390) {
    await p.getByTestId("previa-ver-passo").getByTestId("v2-ver-previa").click();
    await p.getByTestId("v2-folha-previa").getByTestId("previa-tamanho-real-abrir").click();
    return;
  }
  await p.locator('[data-testid="previa-tamanho-real-abrir"]:visible').first().click();
}
