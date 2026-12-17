import { test, expect } from "@playwright/test";

/*
  T9607 — A20 (auditoria pública 03, 16/12; textos fechados pelo coordenador). No anúncio de exemplo auditado (ube-001,
  1 mês): "Valor por 1 mês: R$ 3.960 aprox." e, logo por baixo, "Total da estadia, com as limpezas: R$ 4.660 aprox.". As
  limpezas ficam na linha delas. Trava: no anúncio, "Total" só num valor com todos os custos obrigatórios da estadia (o
  "Total por mês", a soma das parcelas do mês, fica fora desta trava: Dúvidas do PR).
  1280: a caixa de preço da coluna; 390: a composição no topo e a barra fixa.
*/
const sem = (s: string) => s.replace(/\s+/g, " ").trim();
const VALOR = "Valor por 1 mês: R$ 3.960 aprox.";
const TOTAL = "Total da estadia, com as limpezas: R$ 4.660 aprox.";
const TOTAIS = /Total(?! por mês)[^:R]*?:?\s*R\$\s?([\d.]+)/g;

for (const largura of [1280, 390] as const) {
  test(`T9607 — A20 no ube-001 (${largura} px)`, async ({ page }) => {
    await page.setViewportSize({ width: largura, height: largura === 390 ? 844 : 900 });
    await page.goto("/imoveis/ube-001", { waitUntil: "domcontentloaded" });
    const caixa = page.locator("#cartao-preco");
    await expect(caixa.getByTestId("cartao-lateral-estadia")).toHaveText(VALOR, { timeout: 30_000 });
    await expect(caixa.getByTestId("cartao-lateral-estadia-total")).toHaveText(TOTAL);
    await expect(caixa.getByTestId("linha-limpezas-unicas")).toHaveText(/^Limpezas de entrada e saída \(uma vez\): R\$\s?700$/);
    if (largura === 390) {
      await expect(page.getByTestId("barra-total-estadia")).toHaveText(VALOR);
      await expect(page.getByTestId("composicao-total-estadia")).toHaveText(/^Total da estadia, com as limpezas\s*R\$\s?4\.660 aprox\.$/);
    }
    // A trava, na tela inteira: todo "Total … R$ X" (fora o "Total por mês") é o total com as limpezas.
    // A página inteira, todo nó de texto do DOM (o innerText do body não traz a caixa de preço nem a composição).
    const tudo = sem(
      await page.evaluate(() => {
        const partes: string[] = [];
        const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, {
          acceptNode: (n) => (n.parentElement?.closest("script,style,template,noscript") ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT),
        });
        for (let n = w.nextNode(); n; n = w.nextNode()) partes.push(n.textContent ?? "");
        return partes.join(" ");
      }),
    );
    const achados = [...tudo.matchAll(TOTAIS)].map((m) => m[1]);
    expect(achados.length).toBeGreaterThan(0);
    for (const v of achados) expect(v, `"Total" num valor sem todos os custos: ${v}`).toBe("4.660");
  });
}
