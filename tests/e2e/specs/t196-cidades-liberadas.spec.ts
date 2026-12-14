import { test, expect } from "@playwright/test";
import { irAoPassoDoPedido } from "../fixtures/pedido";

/**
 * T196 — ordem 335b4064 (cidades liberadas, item 3): quem pede moradia em cidade ainda fechada vê o convite
 * "A Viva ainda não chegou em <cidade>…"; em Uberlândia (liberada) o convite não aparece. 390 e 1280 px, sem rolagem lateral.
 * Roda depois da migração 0159 (a Action de produção aplica no merge).
 */
for (const largura of [390, 1280]) {
  test(`${largura} px: /pedidos/novo convida a deixar interesse em cidade fechada e não em Uberlândia`, async ({ page }) => {
    await page.setViewportSize({ width: largura, height: 900 });

    await page.goto("/pedidos/novo?cidade=Goi%C3%A2nia&uf=GO", { waitUntil: "domcontentloaded" });
    // Asserção alterada (E1418 F1, formulário em passos aprovado a 12/12/2026): o convite fica no passo 1, com a cidade.
    await irAoPassoDoPedido(page, 1);
    const convite = page.getByTestId("convite-cidade");
    // Asserção alterada (E1486 peça 2, 14/12): o convite é a porta do aviso do mockup 1A ("Não encontrou a sua cidade?",
    // o campo já com a cidade e o Avise-me), em vez da frase "A Viva ainda não chegou…" e do link "Entrar para deixar…".
    await expect(convite).toContainText("Não encontrou a sua cidade?", { timeout: 15_000 });
    await expect(convite).toContainText("Diga qual é e a Viva avisa você quando chegar lá. Sem compromisso.");
    await expect(convite.getByTestId("convite-cidade-campo")).toHaveValue("Goiânia, GO");
    // Visitante sem login: o Avise-me leva a entrar e volta ao pedido (nada é gravado sem sessão).
    await convite.getByRole("button", { name: "Avise-me" }).click();
    await page.waitForURL((u) => u.pathname === "/auth" && (u.searchParams.get("redirect") ?? "").startsWith("/pedidos/novo"));

    await page.goto("/pedidos/novo?cidade=Uberl%C3%A2ndia&uf=MG", { waitUntil: "domcontentloaded" });
    await expect(page.getByTestId("pedido-formulario")).toBeVisible();
    await irAoPassoDoPedido(page, 1);
    await expect(page.getByTestId("pedido-cidade")).toHaveAttribute("data-cidade-escolhida", "1");
    await expect(page.getByTestId("convite-cidade")).toHaveCount(0);

    const semRolagemLateral = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
    expect(semRolagemLateral).toBe(true);
  });
}

test("visitante não entra em /admin/cidades", async ({ page }) => {
  await page.goto("/admin/cidades", { waitUntil: "domcontentloaded" });
  await expect(page).not.toHaveURL(/\/admin\/cidades$/);
});
