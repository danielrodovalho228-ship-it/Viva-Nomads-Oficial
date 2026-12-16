import { test, expect, type Page } from "@playwright/test";
import { NO_LABORATORIO, adm, apagarContas, criarConta, criarImovelPronto, entrar, novaSenha, novoSufixo } from "../fixtures/laboratorio";
import { prepararRascunho } from "../fixtures/rascunho-cadastro";

/*
  T703 — E254-A (decisão do coordenador, 30/10): o total da estadia mínima tem UMA fonte e a conta aberta. Prévia do
  Passo 10, cartão de Meus anúncios e página pública mostram o MESMO total.
  Asserções alteradas (4420 delta 2, ORDEM-DUET-2006, dúvida 5 decidida: alinhar): a prévia do Passo 10 é a MESMA caixa da
  página pública (CaixaDoTotal) — "Total por 3 meses (estadia mínima): R$ X" = 3 × o total do mês, a conta "3 × R$ X" e a
  limpeza numa linha à parte, fora do total; Meus anúncios mostra o mesmo total, com a limpeza numa linha à parte.
  Nenhuma tela do dono soma a limpeza ao total. Antes: a prévia e Meus anúncios diziam "Estadia mínima (3 meses)" com a
  limpeza somada na conta.
  MUDANÇA DECLARADA (E1328, etapa D — Passo 10): a prévia do Passo 10 é a do "Ver no tamanho real" (aberta da prévia
  lateral no computador, da folha do "Ver prévia" no telemóvel) — a mesma caixa da página pública.
   1. mínimo de 3 meses + limpeza R$ 450 → os três lugares iguais (1280 e 390);
   2. mínimo de 1 mês → o cartão de Meus anúncios diz "Total por 1 mês (estadia mínima)";
   3. sem limpeza → a conta não menciona limpeza e não há linha de limpezas.
*/
const SAIDA = "tests/laboratorio/saida";
const senha = novaSenha();
const sufixo = novoSufixo();
const dono = { email: `dono.t703.${sufixo}@lab.vivanomads.test`, nome: "Tina Total", role: "owner" as const };
const ids: { dono?: string; tres?: string; um?: string; semLimpeza?: string } = {};
const LARGURAS = [1280, 390] as const;

async function ajustar(id: string, campos: Record<string, unknown>) {
  const { error } = await adm().from("properties").update(campos).eq("id", id);
  expect(error).toBeNull();
}

/** "R$ 10.800,00" ou "R$ 10.800" → 10800 */
const reais = (t: string) => Number((t.match(/R\$\s?([\d.]+(?:,\d{2})?)/)?.[1] ?? "").replace(/\./g, "").replace(",", "."));

/** O mesmo anúncio no rascunho (draft_data, que o assistente lê) e no banco (que o cartão e a página leem). */
const PRECO = { mensal: 3000, condominio: 450, limpeza: 450 };
async function rascunhoComPreco(donoId: string, titulo: string, minDias: number, limpeza: number): Promise<string> {
  const id = await prepararRascunho(donoId, titulo, {
    monthlyPrice: String(PRECO.mensal), condoFee: String(PRECO.condominio), minPeriod: String(minDias), prepFee: limpeza,
    utilitiesMode: "real", utilitiesEstimate: 0,
  });
  await ajustar(id, {
    monthly_price: PRECO.mensal, condo_fee: PRECO.condominio, min_period_days: minDias, prep_fee: limpeza,
    utilities_mode: "real", utilities_estimate: 0, checkout_cleaning_enabled: false, checkout_cleaning_fee: 0,
  });
  return id;
}

/**
 * MUDANÇA DECLARADA (E1328, etapa D — Passo 10, decisão do coordenador de 06/12): a Revisão já não tem os preços dentro
 * da página (previa-precos, previa-preco-*) — a prévia lateral é a prévia inteira, e os preços dela são o cartão do
 * "Ver no tamanho real" (a caixa da página pública). No computador abre-se da prévia lateral (novo-resumo); no
 * telemóvel, de dentro da folha do "Ver prévia".
 */
async function abrirCartaoDaPrevia(p: Page, largura: number) {
  await expect(p.getByTestId("etapa-revisar").locator('[data-testid="previa-precos"], [data-testid^="previa-preco-"]')).toHaveCount(0);
  if (largura < 1024) {
    await p.getByTestId("previa-ver-passo").getByTestId("v2-ver-previa").click();
    await p.getByTestId("v2-folha-previa").getByTestId("previa-tamanho-real-abrir").click();
  } else {
    await p.getByTestId("novo-resumo").getByTestId("previa-tamanho-real-abrir").click();
  }
  return p.getByTestId("previa-tamanho-real").getByTestId("previa-real-cartao");
}

/** A caixa do total (a mesma na prévia e na página): o texto do total, a conta numa linha e a linha das limpezas (ou null). */
async function lerCaixa(raiz: ReturnType<Page["locator"]>) {
  const total = raiz.getByTestId("cartao-lateral-estadia");
  // Asserção alterada (A20, 16/12): a caixa do anúncio e a barra do celular dizem "Valor por N meses/dias: R$ X" (o mesmo número, sem a palavra "Total"; o total da estadia, com as limpezas, vem logo por baixo).
  await expect(total).toContainText("Valor por 3 meses:", { timeout: 30_000 });
  const limpezas = raiz.getByTestId("linha-limpezas-unicas");
  return {
    total: (await total.innerText()).replace(/\s+/g, " ").trim(),
    // FormulaDoTotal desenha a conta em lista: as quebras de linha viram espaço.
    conta: (await raiz.getByTestId("cartao-lateral-estadia-conta").innerText()).trim().replace(/\s*\n\s*/g, " "),
    limpezas: (await limpezas.count()) ? (await limpezas.innerText()).trim() : null,
  };
}
const valorDoTotal = (t: string) => reais(t.slice(t.indexOf(": ") + 2));

test.describe("T703 — E254-A: total da estadia mínima, uma fonte e a conta aberta", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório.");
  test.describe.configure({ mode: "serial", timeout: 180_000 });
  test.use({ actionTimeout: 15_000, navigationTimeout: 30_000 });

  test.beforeAll(async () => {
    ids.dono = await criarConta(dono, senha);
    ids.tres = await rascunhoComPreco(ids.dono, `Studio três meses ${sufixo}`, 90, PRECO.limpeza);
    ids.um = await criarImovelPronto(ids.dono, `Studio um mês ${sufixo}`, { ativo: true });
    await ajustar(ids.um, { min_period_days: 30, checkout_cleaning_enabled: true, checkout_cleaning_fee: 450 });
  });
  test.afterAll(async () => {
    await apagarContas([ids.dono!]);
  });

  test("1. mínimo de 3 meses + limpeza R$ 450: prévia, Meus anúncios e página pública com o mesmo total; a limpeza à parte", async ({ browser }) => {
    // Prévia do Passo 10 (rascunho): a mesma caixa da página pública.
    let ref: Awaited<ReturnType<typeof lerCaixa>> | null = null;
    const mesRef = PRECO.mensal + PRECO.condominio;
    for (const largura of LARGURAS) {
      const p = await entrar(browser, dono.email, senha);
      await p.setViewportSize({ width: largura, height: largura === 390 ? 844 : 900 });
      await p.goto(`/dashboard/imoveis/novo?draft=${ids.tres}&etapa=revisao`, { waitUntil: "domcontentloaded" });
      await p.getByTestId("etapa-revisar").waitFor({ timeout: 30_000 });
      const cartao = await abrirCartaoDaPrevia(p, largura);
      const previa = await lerCaixa(cartao);
      // A limpeza nunca entra no total: 3 × o total do mês, a conta "3 × R$ X" e a limpeza na linha à parte.
      expect(valorDoTotal(previa.total)).toBe(3 * mesRef);
      expect(previa.conta).toMatch(/^3 × R\$\s?[\d.]+(,\d{2})?$/);
      expect(previa.limpezas).toMatch(/^Limpeza de entrada \(uma vez\): R\$\s?450$/);
      if (ref) expect(previa).toEqual(ref);
      ref = previa;
      await cartao.scrollIntoViewIfNeeded();
      await p.screenshot({ path: `${SAIDA}/t703-previa-${largura}.png` });
      await p.context().close();
    }

    // Publicado: Meus anúncios e a página pública.
    await ajustar(ids.tres!, { status: "active" });
    for (const largura of LARGURAS) {
      const p = await entrar(browser, dono.email, senha);
      await p.setViewportSize({ width: largura, height: largura === 390 ? 844 : 900 });
      await p.goto("/dashboard/imoveis", { waitUntil: "domcontentloaded" });
      const cartao = p.getByTestId("preco-contexto").filter({ hasText: /Total por 3 meses \(estadia mínima\)/ });
      await expect(cartao).toHaveCount(1, { timeout: 30_000 });
      // O mesmo texto do total da prévia e da página (sem a limpeza); a limpeza numa linha à parte, logo abaixo.
      // Asserção alterada (A20, 16/12): a página diz "Valor por 3 meses: R$ X" e Meus anúncios segue com "Total por 3 meses
      // (estadia mínima): R$ X" (fora do A20, Dúvida do PR): o mesmo número, lido depois do rótulo de cada um.
      const doCartao = (await cartao.innerText()).replace(/\s+/g, " ");
      expect(valorDoTotal(doCartao.slice(doCartao.indexOf("Total por 3 meses")))).toBe(valorDoTotal(ref!.total));
      await expect(cartao.locator("xpath=following-sibling::p[@data-testid='anuncio-limpezas-unicas'][1]")).toHaveText(ref!.limpezas!);
      await cartao.scrollIntoViewIfNeeded();
      await p.screenshot({ path: `${SAIDA}/t703-meus-anuncios-${largura}.png` });

      await p.goto(`/imoveis/${ids.tres}`, { waitUntil: "domcontentloaded" });
      const lateral = p.locator("#cartao-preco");
      // A página pública: o MESMO total, a MESMA conta e a MESMA linha das limpezas da prévia.
      expect(await lerCaixa(lateral)).toEqual(ref);
      // O total do mês da página é o que a conta multiplica (mensal + condomínio, sem contas fixas no anúncio do teste).
      expect(reais(await lateral.getByTestId("total-por-mes").innerText())).toBe(mesRef);
      if (largura === 390) expect(valorDoTotal(await p.getByTestId("barra-total-estadia").innerText())).toBe(3 * mesRef);
      await lateral.scrollIntoViewIfNeeded();
      await p.screenshot({ path: `${SAIDA}/t703-publica-${largura}.png` });
      await p.context().close();
    }
  });

  test("2. mínimo de 1 mês: o cartão de Meus anúncios diz o total em 1 mês (E777: o total é sempre R$ Y em N mês/meses)", async ({ browser }) => {
    const p = await entrar(browser, dono.email, senha);
    await p.setViewportSize({ width: 1280, height: 900 });
    await p.goto("/dashboard/imoveis", { waitUntil: "domcontentloaded" });
    await expect(p.getByTestId("preco-contexto").filter({ hasText: /Total por 3 meses \(estadia mínima\)/ })).toHaveCount(1, { timeout: 30_000 });
    await expect(p.getByText(/Total por 1 mês \(estadia mínima\)/)).toHaveCount(1);
    await p.context().close();
  });

  test("3. sem limpeza: a conta não menciona limpeza", async ({ browser }) => {
    ids.semLimpeza = await rascunhoComPreco(ids.dono!, `Studio sem limpeza ${sufixo}`, 90, 0);
    const p = await entrar(browser, dono.email, senha);
    await p.setViewportSize({ width: 1280, height: 900 });
    await p.goto(`/dashboard/imoveis/novo?draft=${ids.semLimpeza}&etapa=revisao`, { waitUntil: "domcontentloaded" });
    await p.getByTestId("etapa-revisar").waitFor({ timeout: 30_000 });
    const previa = await lerCaixa(await abrirCartaoDaPrevia(p, 1280));
    expect(previa.conta).toMatch(/^3 × R\$/);
    expect(previa.conta).not.toMatch(/limpeza/i);
    expect(previa.limpezas).toBeNull();
    await p.context().close();
  });
});
