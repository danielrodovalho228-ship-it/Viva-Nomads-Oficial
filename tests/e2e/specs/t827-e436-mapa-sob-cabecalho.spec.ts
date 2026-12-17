import { test, expect } from "@playwright/test";

/*
  T827 — E436 (D-V11): com o mapa do anúncio rolado para baixo do cabeçalho fixo, quem fica por cima na faixa do
  cabeçalho é o CABEÇALHO (antes o aviso do E419 passava por cima). O aviso segue visível no quadro. 1280 e 390.
*/
for (const largura of [1280, 390] as const) {
  test(`T827 — mapa por baixo do cabeçalho (${largura} px)`, { tag: ["@E436", "@ao-vivo-seguro"] }, async ({ page }) => {
    await page.setViewportSize({ width: largura, height: 900 });
    const r = await page.goto("/imoveis/ube-001", { waitUntil: "domcontentloaded" });
    test.skip(!r || r.status() === 404, "Sem o anúncio de exemplo ube-001 neste ambiente.");
    // Asserção alterada (Grupo C do laboratório, E1454 fatia 1, 17/12): sem mapa-base (o laboratório não tem a chave, t258)
    // o mockup aprovado põe o desenho da zona (mapa-zona) no lugar do mapa; com base, o quadro do mapa. A regra é a mesma:
    // rolado para baixo do cabeçalho fixo, quem fica por cima é o cabeçalho.
    const quadro = page.locator('[data-testid="mapa-quadro"], [data-testid="mapa-zona"]').first();
    // Asserção alterada (Grupo C do laboratório, 17/12): a rota tem loading.tsx (streaming); "attached" apanhava o quadro
    // ainda no bloco escondido do streaming, antes de entrar na página, e a medida caía na faixa de pré-lançamento.
    await expect(quadro).toBeVisible({ timeout: 30_000 });
    const noTopo = await quadro.evaluate((q) => {
      document.documentElement.style.scrollBehavior = "auto";
      q.scrollIntoView({ block: "start", behavior: "instant" });
      const b = q.getBoundingClientRect();
      const el = document.elementFromPoint(Math.round(b.left + b.width / 2), 20);
      return el?.closest("header") ? "cabecalho" : el?.closest('[data-testid="mapa-quadro"], [data-testid="mapa-zona"]') ? "mapa" : el?.tagName ?? "nada";
    });
    expect(noTopo).toBe("cabecalho");
    if (await page.getByTestId("mapa-indisponivel").count()) {
      await quadro.scrollIntoViewIfNeeded();
      await expect(page.getByTestId("mapa-indisponivel").first()).toBeVisible();
    }
  });
}
