import { test, expect } from "@playwright/test";

/**
 * L-43 (vigia, 24/10): o painel e a /buscar não assentam em "networkidle" (t183, L-40); espera até 10 s e segue para o elemento.
 * T113 — Busca por descrição (ordem c470bb63, Próximo do FF 2/6), pública, 390 px.
 * A frase vira filtros (chips); tirar um chip tira só aquele filtro; sem IA ligada vale o leitor local.
 * E82-A: a descrição saiu da página — "Descrever o que procuro" (linha da contagem) abre uma folha, que fecha ao
 * aplicar. Os filtros da frase aparecem na URL e nas pílulas; um filtro se tira sozinho pela folha de filtros.
 */
test.describe("T113 — Busca por descrição", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  // Asserção alterada (E1417, 13/12): a Sugestão A do Daniel tirou "Descrever o que procuro" da página (era um dos dois elos do bloco
  // que saiu). A folha e o leitor da descrição ficam no código (ver as Dúvidas do PR do E1417); pela tela, já não há
  // porta. A API da descrição continua a responder só filtros.
  test("E1417: a porta 'Descrever o que procuro' saiu da página (a frase já não vira chips pela tela)", async ({ page }) => {
    await page.goto("/buscar", { waitUntil: "domcontentloaded" });
    await page.waitForLoadState("networkidle", { timeout: 10_000 }).catch(() => {});
    await expect(page.getByTestId("barra-busca")).toBeVisible();
    await expect(page.getByTestId("abrir-descrever")).toHaveCount(0);
    await expect(page.getByTestId("folha-descrever")).toHaveCount(0);
  });

  test("a API da descrição nunca devolve imóvel", async ({ request }) => {
    const r = await request.post("/api/busca/descricao", { data: { descricao: "2 quartos até 2500" } });
    expect([200, 429]).toContain(r.status());
    const corpo = await r.json();
    expect(Object.keys(corpo).sort()).toEqual(["filtros", "origem"]);
  });
});
