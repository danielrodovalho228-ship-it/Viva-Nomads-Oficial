import { expect, type Locator } from "@playwright/test";

/*
  E1454 fatia 2 (12/12): o botão de abrir e fechar da página do anúncio (AbreFecha, com aria-expanded). Um clique dado
  antes da hidratação perde-se (lab 3c9bd126): estas funções repetem o toque até o botão chegar ao estado pedido, e nunca
  tocam de novo num botão que já lá está (não fecham o que acabou de abrir).
*/
async function levarA(botao: Locator, estado: "true" | "false") {
  await expect(async () => {
    if ((await botao.getAttribute("aria-expanded")) !== estado) await botao.click({ timeout: 3_000 });
    await expect(botao).toHaveAttribute("aria-expanded", estado, { timeout: 2_000 });
  }).toPass({ timeout: 30_000 });
}

export const abrirAbreFecha = (botao: Locator) => levarA(botao, "true");
export const fecharAbreFecha = (botao: Locator) => levarA(botao, "false");
