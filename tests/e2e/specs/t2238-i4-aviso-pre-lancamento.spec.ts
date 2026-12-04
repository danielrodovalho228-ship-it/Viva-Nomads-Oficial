import { test, expect } from "@playwright/test";

/*
  T2238 — I4 (PR 4317): /pedidos/novo, em pré-lançamento, mostra o aviso de poucos proprietários na coluna do formulário,
  legível a 390 e a 1280 px (visível, com tamanho de texto real — não sr-only, não invisível, não display:none) e com o
  texto exato. Página pública. Fecho da Pista 3 (fugas A2, A4–A8 da mordida).
*/
const AVISO =
  "Estamos em pré-lançamento: ainda há poucos proprietários na plataforma. Seu pedido fica publicado e pode ser respondido por quem anunciar na sua cidade, mas as respostas podem demorar.";

for (const [largura, altura] of [[390, 844], [1280, 900]] as const) {
  test(`a ${largura} px: o aviso de pré-lançamento aparece no formulário, legível e com o texto exato`, async ({ page }) => {
    await page.setViewportSize({ width: largura, height: altura });
    await page.goto("/pedidos/novo", { waitUntil: "domcontentloaded" });
    const formulario = page.getByTestId("pedido-formulario");
    await expect(formulario).toBeVisible({ timeout: 30_000 });
    const aviso = formulario.getByTestId("pedido-aviso-pre-lancamento");
    await expect(aviso).toBeVisible();
    await expect(aviso).toHaveText(AVISO);
    const caixa = await aviso.boundingBox();
    expect(caixa, "o aviso ocupa espaço no ecrã").not.toBeNull();
    expect(caixa!.width).toBeGreaterThan(200);
    expect(caixa!.height).toBeGreaterThan(30);
    expect(caixa!.x + caixa!.width).toBeLessThanOrEqual(largura + 1);
    const estilo = await aviso.evaluate((el) => {
      const s = getComputedStyle(el);
      return { vis: s.visibility, op: s.opacity, clip: s.clipPath + "|" + s.clip };
    });
    expect(estilo.vis).toBe("visible");
    expect(Number(estilo.op)).toBeGreaterThan(0.9);
    expect(estilo.clip).not.toMatch(/rect\(0|inset\(50%/);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(1);
  });
}
