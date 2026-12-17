import { test, expect, type Page } from "@playwright/test";

/*
  T2044 — E254 (Pista 3, cobertura do mapa das 142; aprovado na ORDEM-DUET-073) @E254 @ao-vivo-seguro
  Regra (E254-A; I3 regra final, ORDEM-DUET-2004): na página pública do imóvel, a estadia mínima mostra o "Total por N meses"
  do cartão com a conta aberta — N × (total por mês) — e o total é exatamente esse produto; o "por mês" da conta é o mesmo
  "Total por mês" do cartão; as limpezas únicas que o anúncio cobra ficam numa linha à parte, fora do total, com a soma dos
  mesmos valores.
  Visitante, só leitura, sem conta e sem gravar nada: vale para qualquer anúncio (pega os 3 primeiros da /buscar).
*/
test.use({ storageState: { cookies: [], origins: [] } });

const reais = (s: string) => Number(s.replace(/[^\d,]/g, "").replace(",", "."));

async function anuncios(p: Page): Promise<string[]> {
  await p.goto("/buscar", { waitUntil: "domcontentloaded" });
  await expect(p.locator('a[href^="/imoveis/"]').first()).toBeVisible({ timeout: 30_000 });
  const hrefs = await p.locator('a[href^="/imoveis/"]').evaluateAll((as) => as.map((a) => a.getAttribute("href")!).filter((h) => /^\/imoveis\/[^/?#]+$/.test(h)));
  return [...new Set(hrefs)].slice(0, 3);
}

test.describe("T2044 — E254: estadia mínima = N × total por mês + limpezas únicas @E254 @ao-vivo-seguro", () => {
  test("nos 3 primeiros anúncios da busca, o total da estadia fecha com a conta e com o cartão", async ({ page }) => {
    test.setTimeout(120_000);
    await page.setViewportSize({ width: 1280, height: 900 });
    const lista = await anuncios(page);
    expect(lista.length).toBeGreaterThan(0);
    for (const href of lista) {
      await page.goto(href, { waitUntil: "domcontentloaded" });
      const conta = page.getByTestId("cartao-lateral-estadia-conta").first();
      await expect(conta, `${href}: conta da estadia`).toBeVisible({ timeout: 30_000 });
      // Asserção alterada (I3 regra final, ORDEM-DUET-2004): o total da página é o "Total por N meses" do cartão (N × por mês),
      // com a conta "N × R$ X" numa linha só; as limpezas únicas cobradas ficam numa linha à parte, fora do total, com a soma
      // dos mesmos valores da lista "Fora do total mensal". Antes: a conta somava as limpezas no total.
      const linhas = (await conta.innerText()).split("\n").map((l) => l.trim()).filter(Boolean);
      expect(linhas.length, `${href}: conta numa linha só`).toBe(1);
      const m = linhas[0].match(/^(\d+) × (R\$\s*[\d.,]+)$/);
      expect(m, `${href}: conta "${linhas[0]}"`).not.toBeNull();
      const n = Number(m![1]);
      const porMes = reais(m![2]);
      // O "por mês" da conta é o "Total por mês" do cartão.
      expect(porMes, `${href}: por mês`).toBe(reais(await page.getByTestId("total-por-mes").first().innerText()));
      // O total mostrado é exatamente N × por mês (sem as limpezas únicas).
      const textoTotal = await page.getByTestId("cartao-lateral-estadia").first().innerText();
      // Asserção alterada (A20, 16/12): a caixa do anúncio e a barra do celular dizem "Valor por N meses/dias: R$ X" (o mesmo número, sem a palavra "Total"; o total da estadia, com as limpezas, vem logo por baixo).
      expect(textoTotal, `${href}: rótulo do total`).toMatch(new RegExp(`Valor por ${n} (mês|meses)`));
      const total = reais(textoTotal.slice(textoTotal.indexOf(": ") + 2));
      expect(total, `${href}: total`).toBe(Math.round(n * porMes * 100) / 100);
      // As limpezas únicas cobradas: a linha à parte soma os valores da lista "Fora do total mensal".
      const fora = page.getByTestId("taxas-itemizadas");
      let somaUnicas = 0;
      if (await fora.count()) {
        const t = await fora.first().innerText();
        for (const rotulo of ["Limpeza de preparação", "Limpeza de saída"]) {
          const v = t.match(new RegExp(`${rotulo}\\s*\\n?\\s*(R\\$\\s*[\\d.,]+)`));
          if (v) somaUnicas += reais(v[1]);
        }
      }
      const linhaLimpezas = page.getByTestId("linha-limpezas-unicas");
      if (somaUnicas > 0) expect(reais(await linhaLimpezas.first().innerText()), `${href}: linha das limpezas únicas`).toBe(somaUnicas);
      else await expect(linhaLimpezas, `${href}: sem limpezas únicas, sem linha`).toHaveCount(0);
    }
  });
});
