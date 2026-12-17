import { test, expect } from "@playwright/test";
import { SAMPLE_PROPERTIES } from "../../../src/lib/properties";
import { composicaoDoMes } from "../../../src/lib/cartao-estadia";
import { limpezasUnicasDoAnuncio } from "../../../src/lib/cartao-modelo";

/*
  T1625 — E899 (Daniel, 13/11), T5: cartão = página. O cartão enxuto mostra só "R$ X/mês" e "R$ Y em N meses · aviso"; a composição
  saiu dele e fica na página do imóvel. Lei do E777: os dois números do cartão são os MESMOS da página, e a página mostra, perto
  do preço, as duas composições pelas funções que o cartão usava: composicaoDoMes(p) e a conta de estadiaDoImovel(p, N).
  Na busca, para o ube-001 (contas fixas) e para o ube-003 (contas medidas). Visitante; 390 e 1280 px.
  E1358 (Daniel, 07/12): o cartão mostra UM número, o total da estadia ("R$ Y" + "por N meses"); o "R$ X/mês", o aviso curto e
  o "+ limpezas" saíram do cartão e ficam na página. A lei do E777 segue: o total do cartão é o MESMO da página.
*/
const sem = (s: string) => s.replace(/ /g, " ").replace(/\s+/g, " ").trim();
const CASOS = [
  { id: "ube-001", aviso: "tudo incluído", proibido: "água, luz e gás à parte" },
  { id: "ube-003", aviso: "água, luz e gás à parte", proibido: "tudo incluído" },
];

/** I3: "Total por 3 meses (estadia mínima): R$ 11.880 aprox." → { meses, valor }. */
const totalI3 = (t: string) => {
  // Asserção alterada (A20, 16/12): a caixa do anúncio e a barra do celular dizem "Valor por N meses/dias: R$ X" (o mesmo número, sem a palavra "Total"; o total da estadia, com as limpezas, vem logo por baixo).
  const m = /^Valor por (\d+) (?:mês|meses): R\$ ([\d.]+(?:,\d{2})?)(?: aprox\.)?$/.exec(t);
  if (!m) throw new Error(`total do cartão fora do formato: ${t}`);
  return { meses: Number(m[1]), valor: Number(m[2].replace(/\./g, "").replace(",", ".")) };
};
const reais = (t: string) => Number(t.replace(/[^\d,]/g, "").replace(",", "."));

test.describe("T1625 — E899: cartão = página", { tag: ["@E899", "@ao-vivo-seguro"] }, () => {
  test.use({ storageState: { cookies: [], origins: [] } });
  for (const largura of [390, 1280] as const) {
    for (const caso of CASOS) {
      test(`${caso.id} a ${largura} px: os dois números do cartão são os da página, que mostra as duas composições`, async ({ page }) => {
        test.setTimeout(120_000);
        const p = SAMPLE_PROPERTIES.find((i) => i.id === caso.id)!;
        await page.setViewportSize({ width: largura, height: largura === 390 ? 844 : 900 });
        await page.goto("/buscar?exemplos=1", { waitUntil: "domcontentloaded" });
        const cartao = page.getByTestId("cartao-imovel").filter({ has: page.locator(`a[href="/imoveis/${caso.id}"]`) }).first();
        await expect(cartao.getByTestId("cartao-preco-total")).toBeVisible({ timeout: 40_000 });
        await page.waitForLoadState("networkidle", { timeout: 10_000 }).catch(() => {});

        // Asserção alterada (E1358, 07/12): o cartão mostra só o total da estadia ("R$ Y" + "por N meses[ aprox.]"); o preço do
        // mês, a linha "Total por N meses…", o aviso curto e o "+ limpezas" ficam na página (conferidos abaixo). O cartão nunca
        // traz o aviso do outro regime.
        const totalCartao = reais(sem(await cartao.getByTestId("cartao-preco-total").innerText()));
        const mesesCartao = Number(sem(await cartao.getByTestId("cartao-preco-rotulo").innerText()).match(/por (\d+) m[eê]s/)?.[1] ?? NaN);
        for (const t of ["cartao-preco-mes", "cartao-total-estadia", "cartao-aviso", "cartao-limpezas-unicas"]) await expect(cartao.getByTestId(t)).toHaveCount(0);
        expect(sem(await cartao.innerText())).not.toContain(caso.proibido);
        expect(sem(await cartao.innerText())).not.toMatch(/limpez/i);
        const limpezas = limpezasUnicasDoAnuncio(p);

        // Abre o anúncio pelo próprio cartão (ele inteiro é um link).
        await cartao.getByTestId("cartao-titulo").click();
        await page.waitForURL(new RegExp(`/imoveis/${caso.id}(\\?|$)`), { timeout: 30_000 });
        const lateral = page.locator("#cartao-preco");
        await expect(lateral.getByTestId("cartao-lateral-mes")).toBeVisible({ timeout: 40_000 });

        const precoMes = sem(await lateral.getByTestId("cartao-lateral-mes").innerText());
        const total = sem(await lateral.getByTestId("cartao-lateral-estadia").innerText());
        expect(precoMes).toMatch(/^R\$ [\d.]+$/);
        // Asserção alterada (I3, delta da Charlie, ORDEM-DUET-2001): a página diz "Total por N meses: R$ X [aprox.]" = total por mês × N.
        // Asserção alterada (A20, 16/12): a caixa do anúncio e a barra do celular dizem "Valor por N meses/dias: R$ X" (o mesmo número, sem a palavra "Total"; o total da estadia, com as limpezas, vem logo por baixo).
        expect(total).toMatch(/^Valor por \d+ (mês|meses): R\$\s?[\d.]+(,\d{2})?( aprox\.)?$/);
        const { meses, valor } = totalI3(total);
        expect(valor, "total da página = total por mês × duração").toBe(reais(precoMes) * meses);
        // Asserção alterada (E1358, 07/12): o MESMO total no cartão e na página (mesma duração; o cartão arredonda ao real).
        expect(mesesCartao, "duração: cartão = página").toBe(meses);
        expect(Math.abs(totalCartao - valor), "total: cartão = página").toBeLessThanOrEqual(1);
        // Asserção alterada (I3 regra final, ORDEM-DUET-2004): as limpezas únicas ficam numa linha à parte, fora do total.
        if (limpezas) expect(sem(await lateral.getByTestId("linha-limpezas-unicas").innerText())).toBe(sem(limpezas.linha));
        else await expect(lateral.getByTestId("linha-limpezas-unicas")).toHaveCount(0);

        // As duas composições, com os textos das funções que o cartão usava.
        expect(sem(await lateral.getByTestId("cartao-lateral-mes-composicao").innerText()), "composição do mês").toBe(sem(composicaoDoMes(p)));
        // Asserção alterada (I3 regra final): a conta do total fica N × o mês (antes: a conta de estadiaDoImovel, com as limpezas).
        expect(sem(await lateral.getByTestId("cartao-lateral-estadia-conta").innerText()), "conta do total").toBe(`${meses} × ${precoMes}`);
        expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(1);
      });
    }
  }
});
