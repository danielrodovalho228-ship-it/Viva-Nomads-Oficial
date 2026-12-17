import { test, expect } from "@playwright/test";

/*
  T1603 — E756 (reprovado ao vivo em 11/11): no ube-001 o total de 1 mês (R$ 3.960) excluía as limpezas que a conta da página somava
  (R$ 4.660), e o de 6 meses incluía. Regra única: N × total do mês + limpeza de preparação + limpeza de saída, para qualquer N,
  com a conta aberta. Visitante; 1280 (cartão lateral) e 390 (barra do celular).
  E920: a página não troca mais de período com a última busca guardada; o total é o do período de referência (ver abaixo).
*/
const sem = (s: string) => s.replace(/ /g, " ").replace(/\s+/g, " ").trim();
// E920 (Gerente, 14/11): a página abre E FICA no período de referência (a estadia mínima, como o cartão). Antes estes casos
// guardavam "meses: 1" e "meses: 6" na última busca do aparelho e a página trocava sozinha o total para 6 meses ("R$ 24.460 em
// 6 meses"). Agora, com QUALQUER busca guardada, o total do ube-001 é o de 1 mês, pela regra única, com a conta aberta. A regra
// única com N > 1 segue provada nos unitários (e756-composicao-unica) e no cartão (t1625).
// Asserção alterada (I3 regra final, ORDEM-DUET-2004): o total da página e da barra é o MESMO do cartão ("Total por N meses" =
// mensal × N, sem as limpezas únicas); a conta fica N × o mês e as limpezas únicas vão numa linha à parte, fora do total.
// Antes: "R$ 4.660 em 1 mês" = "1 × R$ 3.960 + limpeza de preparação R$ 450 + limpeza de saída R$ 250".
const REFERENCIA = {
  // Asserção alterada (A20, 16/12): a caixa do anúncio e a barra do celular dizem "Valor por N meses/dias: R$ X" (o mesmo número, sem a palavra "Total"; o total da estadia, com as limpezas, vem logo por baixo).
  total: "Valor por 1 mês: R$ 3.960 aprox.",
  conta: "1 × R$ 3.960",
  limpezas: "Limpezas de entrada e saída (uma vez): R$ 700",
  taxa: "Taxa da Viva para você R$ 0",
  // ASSERÇÃO ALTERADA (ORDEM-DUET-2139): antes "em partes"; a caução lê-se à vista, no início de cada bloco.
  // Asserção alterada (decisão do Gerente de 13/12/2026, dúvidas do #4733): "conferência de saída" → "vistoria de saída".
  caucao: "Caução: 50% do aluguel da estadia, no máximo 3 vezes o valor mensal, paga à vista, no início de cada bloco. A devolução acontece no fim, depois da vistoria de saída.",
};
const CASOS = [{ meses: 1 }, { meses: 6 }];

for (const c of CASOS) {
  test(`ube-001, última busca de ${c.meses} mês(es) guardada no aparelho: cartão lateral e barra do celular dão o total de referência, com a conta`, async ({ page }) => {
    await page.goto("/imoveis/ube-001", { waitUntil: "domcontentloaded" });
    await page.evaluate((m) => localStorage.setItem("vn:ultima-busca", JSON.stringify({ inicio: "", meses: m, pessoas: 0 })), c.meses);
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.reload({ waitUntil: "domcontentloaded" });
    await page.waitForLoadState("networkidle", { timeout: 10_000 }).catch(() => {});
    const lateral = page.locator("#cartao-preco");
    await expect(lateral.getByTestId("cartao-lateral-estadia")).toContainText("1 mês", { timeout: 20_000 });
    // Asserção alterada (4420 delta 3, defeito t1603, ORDEM-DUET-2009): o texto do total é EXATO (o separador "·" saiu do
    // texto e fica fora dele, só visual). Antes: toContain.
    expect(sem(await lateral.getByTestId("cartao-lateral-estadia").innerText())).toBe(REFERENCIA.total);
    expect(sem(await lateral.getByTestId("cartao-lateral-estadia-conta").innerText())).toBe(REFERENCIA.conta);
    expect(sem(await lateral.getByTestId("linha-limpezas-unicas").innerText())).toBe(REFERENCIA.limpezas);
    // 4420 delta 3 (fugitivos Z, ORDEM-DUET-2009/2010): a tela lê a linha da taxa e a da caução. A linha "Taxa da Viva para
    // você: R$ 0" fica na lista do mês; a frase "Sem taxa de plataforma para você." já não existe; a caução em linha própria,
    // fora do total mensal.
    expect(sem(await lateral.locator('[data-testid="total-mensal"] li[data-taxa="viva"]').innerText())).toBe(REFERENCIA.taxa);
    await expect(lateral.getByText(/Sem taxa de plataforma/i)).toHaveCount(0);
    await expect(lateral.getByTestId("sem-taxa-plataforma")).toHaveCount(0);
    expect(sem(await lateral.getByTestId("linha-caucao").innerText())).toBe(REFERENCIA.caucao);
    await expect(lateral.locator('[data-testid="total-mensal"]').getByText(/Caução/)).toHaveCount(0);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.reload({ waitUntil: "domcontentloaded" });
    await page.waitForLoadState("networkidle", { timeout: 10_000 }).catch(() => {});
    await expect(page.getByTestId("barra-total-estadia")).toContainText("1 mês", { timeout: 20_000 });
    expect(sem(await page.getByTestId("barra-total-estadia").innerText())).toBe(REFERENCIA.total);
  });
}

// Escopo ampliado (12/11): a diferença entre anúncios é de dado (condomínio, contas fixas, pacote de limpeza, contas medidas).
// E899 (Daniel, 13/11): o cartão da busca ficou enxuto e NÃO abre mais as composições (antes: cartao-mes-composicao e
// cartao-total-composicao no cartão). Elas são conferidas na PÁGINA do imóvel, pelas mesmas funções; a igualdade de números
// cartão = página continua (aqui e no t1625).
/** I3 (A20): "Valor por 3 meses: R$ 11.880 aprox." → { meses, valor }. */
const totalI3 = (t: string) => {
  // Asserção alterada (A20, 16/12): a caixa do anúncio e a barra do celular dizem "Valor por N meses/dias: R$ X" (o mesmo número, sem a palavra "Total"; o total da estadia, com as limpezas, vem logo por baixo).
  const m = /^Valor por (\d+) (?:mês|meses): R\$ ([\d.]+(?:,\d{2})?)(?: aprox\.)?$/.exec(t);
  if (!m) throw new Error(`total do cartão fora do formato: ${t}`);
  return { meses: Number(m[1]), valor: Number(m[2].replace(/\./g, "").replace(",", ".")) };
};
const reais = (t: string) => Number(t.replace(/[^\d,]/g, "").replace(",", "."));

const MES = [
  { id: "ube-001", mes: "Por mês: valor mensal R$ 3.200 + condomínio R$ 480 + contas R$ 280 = R$ 3.960" },
  { id: "ube-002", mes: "Por mês: valor mensal R$ 2.400 + condomínio R$ 350 + contas R$ 200 + limpeza R$ 180 (2 por mês) = R$ 3.130" },
  { id: "ube-003", mes: "Por mês: valor mensal R$ 4.100 · água, luz e gás medidos à parte, fora do total" },
];
for (const m of MES) {
  test(`${m.id}: o cartão da busca não abre a composição; a página mostra a do /mês e a conta da estadia, com os números do cartão`, async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto("/buscar?exemplos=1", { waitUntil: "domcontentloaded" });
    const cartao = page.getByTestId("cartao-imovel").filter({ has: page.locator(`a[href="/imoveis/${m.id}"]`) }).first();
    // Asserção alterada (E1358, 07/12): o cartão mostra UM total ("R$ Y" + "por N meses"); o "R$ X/mês", a linha
    // "Total por N meses…" e o "+ limpezas" saíram do cartão (seguem na página, conferidos abaixo).
    await expect(cartao.getByTestId("cartao-preco-total")).toBeVisible({ timeout: 20_000 });
    await expect(cartao.getByTestId("cartao-mes-composicao")).toHaveCount(0);
    await expect(cartao.getByTestId("cartao-total-composicao")).toHaveCount(0);
    for (const t of ["cartao-preco-mes", "cartao-total-estadia", "cartao-limpezas-unicas"]) await expect(cartao.getByTestId(t)).toHaveCount(0);
    const totalCartao = reais(sem(await cartao.getByTestId("cartao-preco-total").innerText()));
    const mesesCartao = Number(sem(await cartao.getByTestId("cartao-preco-rotulo").innerText()).match(/por (\d+) m[eê]s/)?.[1] ?? NaN);

    await page.goto(`/imoveis/${m.id}`, { waitUntil: "domcontentloaded" });
    const lateral = page.locator("#cartao-preco");
    await expect(lateral.getByTestId("cartao-lateral-mes-composicao")).toBeVisible({ timeout: 20_000 });
    expect(sem(await lateral.getByTestId("cartao-lateral-mes-composicao").innerText())).toBe(m.mes);
    const precoMes = sem(await lateral.getByTestId("cartao-lateral-mes").innerText());
    const total = sem(await lateral.getByTestId("cartao-lateral-estadia").innerText());
    // Asserção alterada (I3, delta da Charlie, ORDEM-DUET-2001): a página diz "Total por N meses: R$ X [aprox.]" = total por mês × N.
    // Asserção alterada (A20, 16/12): a caixa do anúncio e a barra do celular dizem "Valor por N meses/dias: R$ X" (o mesmo número, sem a palavra "Total"; o total da estadia, com as limpezas, vem logo por baixo).
    expect(total).toMatch(/^Valor por \d+ (mês|meses): R\$\s?[\d.]+(,\d{2})?( aprox\.)?$/);
    const { meses, valor } = totalI3(total);
    expect(valor, "total da página = total por mês × duração").toBe(reais(precoMes) * meses);
    // Asserção alterada (I3 regra final, ORDEM-DUET-2004): a conta fica N × o mês; as limpezas únicas, à parte e fora do total.
    expect(sem(await lateral.getByTestId("cartao-lateral-estadia-conta").innerText())).toBe(`${meses} × ${precoMes}`);
    expect(sem(await lateral.getByTestId("linha-limpezas-unicas").innerText())).toBe("Limpezas de entrada e saída (uma vez): R$ 700");
    // Asserção alterada (E1358, 07/12): a igualdade cartão = página continua no total — a mesma duração e o mesmo valor
    // (o cartão arredonda ao real).
    expect(mesesCartao, "duração do cartão = da página").toBe(meses);
    expect(Math.abs(totalCartao - valor), "total do cartão = da página").toBeLessThanOrEqual(1);
  });
}
