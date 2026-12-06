import { test, expect } from "@playwright/test";

/*
  T2284 — H8 (decisão do Daniel, 05/12): na página inicial, os perfis de "Para quem é" ficam sem os números decorativos
  "01"–"04". No navegador, a 390 e a 1280: cada um dos 4 perfis tem a foto e o texto (título, período, descrição) e
  nenhum número de contagem — nem num elemento, nem num ::before/::after —; a 1280, o texto ocupa a coluna dos números
  (a foto e o texto, sem coluna vazia entre eles).
*/
test.use({ storageState: { cookies: [], origins: [] } });

const PERFIS = ["Executivos em transferência", "Médicos e profissionais de saúde", "Famílias em transição", "Nômades digitais e estudantes"];

for (const largura of [390, 1280] as const) {
  test(`${largura} px: os perfis de "Para quem é" não têm números decorativos`, async ({ page }) => {
    await page.setViewportSize({ width: largura, height: largura === 390 ? 844 : 900 });
    await page.goto("/", { waitUntil: "domcontentloaded" });
    const secao = page.locator("section", { has: page.getByRole("heading", { name: "Feito para morar de verdade, pelo tempo que a vida pedir" }) });
    await expect(secao).toHaveCount(1);
    const leitura = await secao.evaluate((s, perfis) => {
      const linhas = perfis.map((t) => [...s.querySelectorAll("h3")].find((h) => h.textContent?.trim() === t)?.closest(".grid") as HTMLElement | null);
      return linhas.map((l) => {
        if (!l) return null;
        const numeros = [...l.querySelectorAll("*")].filter((e) => /^\s*0?[1-9]\s*$/.test(e.textContent ?? "") && (e as HTMLElement).offsetParent !== null).length;
        const pseudo = [...l.querySelectorAll("*"), l].some((e) => ["::before", "::after"].some((p) => /\d/.test(getComputedStyle(e, p).content.replace(/^none$|^normal$/, ""))));
        const colunas = [...l.children].filter((c) => (c as HTMLElement).offsetParent !== null);
        const r = l.getBoundingClientRect();
        const cs = getComputedStyle(l);
        const texto = colunas.find((c) => c.querySelector("h3"))!.getBoundingClientRect();
        const foto = colunas.find((c) => c.querySelector("img"))!.getBoundingClientRect();
        return {
          numeros,
          pseudo,
          temNumeroNoTexto: /(^|\s)0[1-4](\s|$)/.test(l.innerText),
          colunas: colunas.length,
          // A folga entre a foto e o texto não passa de um vão da grelha (sem coluna vazia no meio).
          folga: Math.round(texto.left > foto.left ? texto.left - foto.right : foto.left - texto.right),
          vao: parseFloat(cs.columnGap) || 0,
          // O texto vai até à borda interna do cartão do lado oposto à foto.
          bordaTexto: Math.round(texto.left > foto.left ? r.right - parseFloat(cs.paddingRight) - texto.right : texto.left - (r.left + parseFloat(cs.paddingLeft))),
        };
      });
    }, PERFIS);
    leitura.forEach((l, k) => {
      expect(l, `perfil ${PERFIS[k]}`).not.toBeNull();
      expect(l!.numeros, `${PERFIS[k]}: nenhum número visível`).toBe(0);
      expect(l!.pseudo, `${PERFIS[k]}: nenhum número em ::before/::after`).toBe(false);
      expect(l!.temNumeroNoTexto, `${PERFIS[k]}: o texto do cartão não tem "0N"`).toBe(false);
      expect(l!.colunas, `${PERFIS[k]}: só a foto e o texto`).toBe(2);
      if (largura === 1280) {
        expect(Math.abs(l!.folga - l!.vao), `${PERFIS[k]}: a foto e o texto separados só pelo vão (${l!.folga} × ${l!.vao})`).toBeLessThanOrEqual(1);
        expect(Math.abs(l!.bordaTexto), `${PERFIS[k]}: o texto chega à borda do cartão`).toBeLessThanOrEqual(1);
      }
    });
  });
}
