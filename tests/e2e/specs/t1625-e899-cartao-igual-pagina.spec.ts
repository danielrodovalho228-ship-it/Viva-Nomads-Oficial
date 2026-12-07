import { test, expect } from "@playwright/test";
import { SAMPLE_PROPERTIES } from "../../../src/lib/properties";
import { composicaoDoMes } from "../../../src/lib/cartao-estadia";
import { limpezasUnicasDoAnuncio } from "../../../src/lib/cartao-modelo";

/*
  T1625 — E899 (Daniel, 13/11), T5: cartão = página. O cartão enxuto mostra só "R$ X/mês" e "R$ Y em N meses · aviso"; a composição
  saiu dele e fica na página do imóvel. Lei do E777: os dois números do cartão são os MESMOS da página, e a página mostra, perto
  do preço, as duas composições pelas funções que o cartão usava: composicaoDoMes(p) e a conta de estadiaDoImovel(p, N).
  Na busca, para o ube-001 (contas fixas) e para o ube-003 (contas medidas). Visitante; 390 e 1280 px.
*/
const sem = (s: string) => s.replace(/ /g, " ").replace(/\s+/g, " ").trim();
const CASOS = [
  { id: "ube-001", aviso: "tudo incluído", proibido: "água, luz e gás à parte" },
  { id: "ube-003", aviso: "água, luz e gás à parte", proibido: "tudo incluído" },
];

/** I3: "Total por 3 meses (estadia mínima): R$ 11.880 aprox." → { meses, valor }. */
const totalI3 = (t: string) => {
  const m = /^Total por (\d+) (?:mês|meses)(?: \(estadia mínima\))?: R\$ ([\d.]+(?:,\d{2})?)(?: aprox\.)?$/.exec(t);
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
        await expect(cartao.getByTestId("cartao-preco-mes")).toBeVisible({ timeout: 40_000 });
        await page.waitForLoadState("networkidle", { timeout: 10_000 }).catch(() => {});

        // O cartão: preço do mês, total da estadia e o aviso curto (nunca o do outro regime).
        const precoMes = sem(await cartao.getByTestId("cartao-preco-mes").innerText());
        const total = sem(await cartao.getByTestId("cartao-total-estadia").innerText());
        const aviso = sem(await cartao.getByTestId("cartao-aviso").innerText());
        expect(precoMes).toMatch(/^R\$ [\d.]+$/);
        // Asserção alterada (I3, delta da Charlie, ORDEM-DUET-2001): o cartão diz "Total por N meses: R$ X [aprox.]" = total por mês × N.
        expect(total).toMatch(/^Total por \d+ (mês|meses)( \(estadia mínima\))?: R\$\s?[\d.]+(,\d{2})?( aprox\.)?$/);
        expect(aviso).toBe(caso.aviso);
        expect(sem(await cartao.innerText())).not.toContain(caso.proibido);
        const { meses, valor } = totalI3(total);
        expect(valor, "total do cartão = total por mês × duração").toBe(reais(precoMes) * meses);
        // I3 (regra final): com limpezas únicas no anúncio (obrigatórias), o cartão diz "+ limpezas …", sem valor; sem elas, nada.
        const limpezas = limpezasUnicasDoAnuncio(p);
        if (limpezas) expect(sem(await cartao.getByTestId("cartao-limpezas-unicas").innerText())).toBe(limpezas.aviso);
        else await expect(cartao.getByTestId("cartao-limpezas-unicas")).toHaveCount(0);

        // Abre o anúncio pelo próprio cartão (ele inteiro é um link).
        await cartao.getByTestId("cartao-titulo").click();
        await page.waitForURL(new RegExp(`/imoveis/${caso.id}(\\?|$)`), { timeout: 30_000 });
        const lateral = page.locator("#cartao-preco");
        await expect(lateral.getByTestId("cartao-lateral-mes")).toBeVisible({ timeout: 40_000 });

        // Os MESMOS números.
        expect(sem(await lateral.getByTestId("cartao-lateral-mes").innerText()), "preço do mês: cartão = página").toBe(precoMes);
        // Asserção alterada (I3 regra final, ORDEM-DUET-2004): o total também é o MESMO — a página diz o "Total por N meses" do
        // cartão (mensal × N); as limpezas únicas ficam numa linha à parte, fora do total, e o cartão só as anuncia, sem valor.
        // Asserção alterada (4420 delta 3, t1603): o texto é o do cartão, exato, sem o separador "·". Antes: `· ${total}`.
        expect(sem(await lateral.getByTestId("cartao-lateral-estadia").innerText()), "total: cartão = página").toBe(total);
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
