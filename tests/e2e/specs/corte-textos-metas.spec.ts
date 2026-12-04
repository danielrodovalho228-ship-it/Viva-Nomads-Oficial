import { test, expect, type Page } from "@playwright/test";

/*
  Item 6 da auditoria anti-"cara de IA" (corte de textos, coordenador 04/12): o texto não volta a crescer sem ninguém ver.
  Metas de palavras VISÍVEIS, sem os cartões de imóveis (data-testid="cartao-imovel") nem o rodapé e sem o texto só para
  leitores de ecrã: página inicial ≤ 600; /para-proprietarios ≤ 500. Medido a 390 e 1280 px, deslogado.
  /para-proprietarios fica acima da meta depois do 1.º corte (576 a 1280 px, medido em 04/12): está marcado test.fail até
  a 2.ª passagem do coordenador. Quando o corte dele entrar e a página passar, este test.fail acusa — tira-se a marca.
*/
test.use({ storageState: { cookies: [], origins: [] } });

async function palavrasVisiveis(page: Page): Promise<number> {
  return page.evaluate(() => {
    const fora = [...document.querySelectorAll('footer, [data-testid="cartao-imovel"], script, style, noscript')];
    const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    let n = 0;
    let t: Node | null;
    while ((t = w.nextNode())) {
      const el = t.parentElement;
      if (!el || fora.some((f) => f.contains(el)) || el.closest(".sr-only")) continue;
      const cs = getComputedStyle(el);
      if (cs.display === "none" || cs.visibility === "hidden") continue;
      const r = el.getBoundingClientRect();
      if (r.width === 0 && r.height === 0) continue;
      n += (t.textContent?.match(/[\p{L}\p{N}][\p{L}\p{N}'’\-.,/%$]*/gu) ?? []).length;
    }
    return n;
  });
}

const PAGINAS = [
  { caminho: "/", meta: 600, acimaDaMeta: false },
  { caminho: "/para-proprietarios", meta: 500, acimaDaMeta: true },
] as const;

for (const largura of [390, 1280] as const) {
  for (const p of PAGINAS) {
    test(`corte de textos — ${p.caminho} a ${largura} px: ${p.meta} palavras visíveis ou menos`, async ({ page }) => {
      test.fail(p.acimaDaMeta, "acima da meta até a 2.ª passagem do coordenador (corte de textos, 04/12)");
      await page.setViewportSize({ width: largura, height: 900 });
      await page.goto(p.caminho, { waitUntil: "networkidle" });
      await expect(page.locator("main")).toBeVisible();
      const n = await palavrasVisiveis(page);
      console.log(`PALAVRAS ${p.caminho} ${largura} = ${n}`);
      test.info().annotations.push({ type: "palavras", description: String(n) });
      expect(n, `${p.caminho} a ${largura} px tem ${n} palavras visíveis`).toBeLessThanOrEqual(p.meta);
    });
  }
}
