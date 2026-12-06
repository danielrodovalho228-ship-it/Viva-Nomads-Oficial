import { test, expect } from "@playwright/test";

/*
  T2283 — H7 (decisão do Daniel, 05/12): em /para-proprietarios, o título do banner "Seu imóvel mobiliado ocupado por
  meses, com contrato" fica de UMA só cor — a palavra "meses" deixa de sair a verde-lima. No navegador, a 390 e a 1280:
  o título é o texto inteiro, sem nenhum elemento lá dentro, e cada carácter tem a cor do h1 (lido pelo intervalo do
  texto, não só pelo h1). Mordida da Pista 3 (A5): também a cor da primeira linha e da primeira letra (::first-line,
  ::first-letter) é a do título. Limite nomeado pelo Gerente (A8): o sublinhado verde no título inteiro não é lido aqui.
*/
test.use({ storageState: { cookies: [], origins: [] } });

const TITULO = "Seu imóvel mobiliado ocupado por meses, com contrato";

for (const largura of [390, 1280] as const) {
  test(`${largura} px: o título do banner é de uma só cor, sem destaque na palavra "meses"`, async ({ page }) => {
    await page.setViewportSize({ width: largura, height: largura === 390 ? 844 : 900 });
    await page.goto("/para-proprietarios", { waitUntil: "domcontentloaded" });
    const h1 = page.locator("h1").first();
    await expect(h1).toHaveText(TITULO);
    const leitura = await h1.evaluate((el) => {
      const corDoH1 = getComputedStyle(el).color;
      // A cor de cada nó de texto é a do elemento que o contém; e nenhum elemento dentro do h1.
      const cores: string[] = [];
      const andar = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      while (andar.nextNode()) {
        const pai = andar.currentNode.parentElement!;
        if ((andar.currentNode.textContent ?? "").trim()) cores.push(getComputedStyle(pai).color);
      }
      // A5 (mordida da Pista 3): a primeira linha e a primeira letra também têm a cor do título.
      const primeiraLinha = getComputedStyle(el, "::first-line").color;
      const primeiraLetra = getComputedStyle(el, "::first-letter").color;
      return { corDoH1, cores, filhos: el.children.length, fundoTexto: getComputedStyle(el).backgroundImage, primeiraLinha, primeiraLetra };
    });
    expect(leitura.filhos, "nenhum elemento dentro do título").toBe(0);
    expect(new Set(leitura.cores), "uma só cor em todo o título").toEqual(new Set([leitura.corDoH1]));
    expect(leitura.fundoTexto, "sem gradiente de texto no título").toBe("none");
    expect(leitura.primeiraLinha, "a primeira linha tem a cor do título").toBe(leitura.corDoH1);
    expect(leitura.primeiraLetra, "a primeira letra tem a cor do título").toBe(leitura.corDoH1);
  });
}
