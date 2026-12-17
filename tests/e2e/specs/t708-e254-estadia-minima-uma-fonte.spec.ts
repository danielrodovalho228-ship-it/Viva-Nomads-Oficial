import { test, expect, type Locator, type Page } from "@playwright/test";
import { NO_LABORATORIO, adm, apagarContas, criarConta, criarImovelPronto, entrar, novaSenha, novoSufixo } from "../fixtures/laboratorio";
import { prepararRascunho, reais } from "../fixtures/rascunho-cadastro";

/*
  T708 — E254-A (PR #1601), o que a T703 não cobre: o total da estadia mínima é o MESMO número, com a MESMA conta aberta,
  em todo lugar que o mostra — e esse número é o que sai do que o dono informou (não só "os lugares batem entre si").
  Números diferentes da T703 (lá: 3 meses, R$ 3.000 + condomínio, só preparação):
   1. dono informa R$ 2.800 + condomínio R$ 380 + contas fixas R$ 220, mínimo de 120 dias, limpeza de preparação R$ 300
      → Total por mês R$ 3.400 e "Estadia mínima (4 meses)" R$ 13.900 = "4 × R$ 3.400 + limpeza de preparação R$ 300"
      na prévia do Passo 10 (1280 e 390) — E1328: a prévia é o "Ver no tamanho real" (o cartão de preço da página), com o
      mesmo Total por mês e a preparação fora dele;
   2. o mesmo anúncio publicado: cartão de Meus anúncios, cartão de preço da página pública e (390) a barra fixa do
      celular com o mesmo total e a mesma conta; a preparação está em "Fora do total mensal" e não no Total por mês;
   3. anúncio publicado com DOIS pagamentos únicos (preparação R$ 300 + limpeza de saída R$ 250, configurada no editor) e
      mínimo de 150 dias: "5 × R$ 2.500 + limpeza de preparação R$ 300 + limpeza de saída R$ 250" = R$ 13.050 em Meus
      anúncios, no cartão público e na barra do celular; nenhuma das duas limpezas entra no Total por mês;
   4. (L-77, corrigida no #1606) o "Ver no tamanho real" do Passo 10 ("assim o morador vê") deveria mostrar no cartão o
      mesmo "R$ 13.900 em 4 meses" + a conta da página pública; hoje o PriceCard da prévia é chamado sem `meses` (= 1) e
      a linha não aparece.
  Asserções alteradas (4420 delta 2, ORDEM-DUET-2006, dúvida 5 decidida: alinhar): a prévia do Passo 10 é a MESMA caixa da
  página pública (CaixaDoTotal) e Meus anúncios mostra o mesmo total — "Total por N meses (estadia mínima)" = N × o total
  do mês, a conta "N × R$ X" e as limpezas únicas numa linha à parte, fora do total, em todas as telas do dono. Antes: a
  prévia e Meus anúncios diziam "Estadia mínima (N meses)" com as limpezas somadas (R$ 13.900 / R$ 13.050).
  Reconferência pedida pelo Muse (31/10, QA ao vivo de 29/10): o cartão de Meus anúncios mostra a "Estadia mínima" —
  quando o mínimo passa de 1 mês (com 30 dias, por desenho, só o valor mensal) — rodada no lab-crítico sobre a main atual.
*/
const SAIDA = "tests/laboratorio/saida";
const senha = novaSenha();
const sufixo = novoSufixo();
const dono = { email: `dono.t708.${sufixo}@lab.vivanomads.test`, nome: "Otto Uma Fonte", role: "owner" as const };
const ids: { dono?: string; quatro?: string; cinco?: string } = {};
const LARGURAS = [1280, 390] as const;
const altura = (l: number) => (l === 390 ? 844 : 900);

/** O que o dono informa (caso 1/2): o total esperado sai daqui, não de outra tela. */
const QUATRO = { mensal: 2800, condominio: 380, contas: 220, dias: 120, preparacao: 300 };
const MES_QUATRO = QUATRO.mensal + QUATRO.condominio + QUATRO.contas; // 3400
const TOTAL_QUATRO = 4 * MES_QUATRO + QUATRO.preparacao; // 13900
/** Caso 3: publicado, com a limpeza de saída do editor. */
const CINCO = { mensal: 2500, dias: 150, preparacao: 300, saida: 250 };
const TOTAL_CINCO = 5 * CINCO.mensal + CINCO.preparacao + CINCO.saida; // 13050

const R = String.raw`R\$\s?`;

async function ajustar(id: string, campos: Record<string, unknown>) {
  const { error } = await adm().from("properties").update(campos).eq("id", id);
  expect(error).toBeNull();
}

async function nova(browser: Parameters<typeof entrar>[0], largura: number): Promise<Page> {
  const p = await entrar(browser, dono.email, senha);
  await p.setViewportSize({ width: largura, height: altura(largura) });
  return p;
}

/** Cartão de Meus anúncios: o total "Total por N meses (estadia mínima): R$ X" (sem limpezas) e a linha das limpezas à parte. */
async function linhaMeusAnuncios(p: Page, meses: number) {
  await p.goto("/dashboard/imoveis", { waitUntil: "domcontentloaded" });
  const cartao = p.getByTestId("preco-contexto").filter({ hasText: `Total por ${meses} meses (estadia mínima)` });
  await expect(cartao).toHaveCount(1, { timeout: 30_000 });
  const texto = await cartao.innerText();
  const linha = texto.slice(texto.indexOf("Total por")).split("\n")[0].trim();
  const limpezas = (await cartao.locator("xpath=following-sibling::p[@data-testid='anuncio-limpezas-unicas'][1]").innerText()).trim();
  return { cartao, total: reais(linha.slice(linha.indexOf(": ") + 2)), limpezas };
}

/** "Total por 4 meses (estadia mínima): R$ 13.600" → 13600 (o valor depois dos dois pontos). */
const valorDoTotal = (t: string) => reais(t.slice(t.indexOf(": ") + 2));

/**
 * Cartão de preço da página pública + (390) barra fixa do celular.
 * Asserção alterada (I3 regra final, ORDEM-DUET-2004): a página diz o "Total por N meses" do cartão da busca (N × o total do mês,
 * sem as limpezas únicas), com a conta "N × R$ X", e as limpezas únicas numa linha à parte (`limpezas`), fora do total.
 * A prévia do Passo 10 e Meus anúncios (superfícies do dono) seguem com "Estadia mínima (N meses)" e a conta com as limpezas.
 */
async function lerPublica(p: Page, meses: number, largura: number) {
  const lateral = p.locator("#cartao-preco");
  // Asserção alterada (A20, 16/12): a caixa do anúncio e a barra do celular dizem "Valor por N meses/dias: R$ X" (o mesmo número, sem a palavra "Total"; o total da estadia, com as limpezas, vem logo por baixo).
  await expect(lateral.getByTestId("cartao-lateral-estadia")).toContainText(`Valor por ${meses} meses:`, { timeout: 20_000 });
  const total = valorDoTotal(await lateral.getByTestId("cartao-lateral-estadia").innerText());
  // FormulaDoTotal desenha a conta em lista (uma parcela por linha): as quebras de linha viram espaço.
  const conta = (await lateral.getByTestId("cartao-lateral-estadia-conta").innerText()).trim().replace(/\s*\n\s*/g, " ");
  const limpezas = (await lateral.getByTestId("linha-limpezas-unicas").innerText()).trim();
  const mes = reais(await lateral.getByTestId("total-por-mes").innerText());
  let barra: { total: number; mes: number } | null = null;
  if (largura === 390) {
    const b = p.getByTestId("barra-fixa-imovel");
    // Asserção alterada (A20, 16/12): a caixa do anúncio (também no tamanho real da prévia) e a barra do celular dizem "Valor por N meses: R$ X" (o mesmo número, sem a palavra "Total").
    await expect(b.getByTestId("barra-total-estadia")).toContainText(`Valor por ${meses} meses:`);
    barra = { total: valorDoTotal(await b.getByTestId("barra-total-estadia").innerText()), mes: reais(await b.getByTestId("barra-preco-mes").innerText()) };
  }
  return { lateral, total, conta, limpezas, mes, barra };
}

const taxa = (lateral: Locator, chave: string) => lateral.getByTestId("taxas-itemizadas").locator(`li[data-taxa="${chave}"]`);

/**
 * MUDANÇA DECLARADA (E1328, etapa D — Passo 10, decisão do coordenador de 06/12): a Revisão já não tem os três preços
 * dentro da página (previa-preco-*, previa-conta-estadia) — a prévia lateral é a prévia inteira, e os preços dela são o
 * cartão do "Ver no tamanho real" (o PriceCard da página pública). No computador abre-se da prévia lateral
 * (novo-resumo); no telemóvel, de dentro da folha do "Ver prévia" (sem prévia lateral).
 */
async function cartaoDoTamanhoReal(p: Page, largura: number): Promise<Locator> {
  await expect(p.getByTestId("etapa-revisar").locator('[data-testid="previa-precos"], [data-testid^="previa-preco-"], [data-testid="previa-conta-estadia"]')).toHaveCount(0);
  if (largura < 1024) {
    await p.getByTestId("previa-ver-passo").getByTestId("v2-ver-previa").click();
    await p.getByTestId("v2-folha-previa").getByTestId("previa-tamanho-real-abrir").click();
  } else {
    await p.getByTestId("novo-resumo").getByTestId("previa-tamanho-real-abrir").click();
  }
  const cartao = p.getByTestId("previa-tamanho-real").getByTestId("previa-real-cartao");
  await expect(cartao.getByTestId("total-por-mes")).toBeVisible({ timeout: 30_000 });
  return cartao;
}

test.describe("T708 — E254-A: o mesmo total da estadia mínima em todo lugar, com a conta aberta", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório.");
  test.describe.configure({ mode: "serial", timeout: 180_000 });
  test.use({ actionTimeout: 15_000, navigationTimeout: 30_000 });

  test.beforeAll(async () => {
    ids.dono = await criarConta(dono, senha);
    await adm().from("profiles").update({ is_teste: true }).eq("id", ids.dono);
    // Caso 1/2: o mesmo anúncio no assistente (draft_data) e no banco — gravado antes de qualquer visita à página pública.
    ids.quatro = await prepararRascunho(ids.dono, `Studio quatro meses ${sufixo}`, {
      monthlyPrice: String(QUATRO.mensal), condoFee: String(QUATRO.condominio), minPeriod: String(QUATRO.dias),
      utilitiesMode: "fixed", utilitiesEstimate: QUATRO.contas, prepFee: QUATRO.preparacao,
    });
    await ajustar(ids.quatro, {
      monthly_price: QUATRO.mensal, condo_fee: QUATRO.condominio, min_period_days: QUATRO.dias, utilities_mode: "fixed",
      utilities_estimate: QUATRO.contas, prep_fee: QUATRO.preparacao, checkout_cleaning_enabled: false, checkout_cleaning_fee: 0, limpeza_estadia: null,
    });
    // Caso 3: publicado, com a limpeza de saída (o editor a configura; não passa pelo assistente).
    ids.cinco = await criarImovelPronto(ids.dono, `Studio cinco meses ${sufixo}`, { ativo: true, preco: CINCO.mensal });
    await ajustar(ids.cinco, {
      monthly_price: CINCO.mensal, condo_fee: 0, utilities_mode: "real", utilities_estimate: 0, min_period_days: CINCO.dias,
      prep_fee: CINCO.preparacao, checkout_cleaning_enabled: true, checkout_cleaning_fee: CINCO.saida, limpeza_estadia: null,
    });
  });
  test.afterAll(async () => {
    await apagarContas([ids.dono!]);
  });

  for (const largura of LARGURAS) {
    test(`1. ${largura} px: prévia do Passo 10 = página: Total por 4 meses = 4 × R$ 3.400, preparação à parte; o tamanho real com o mesmo Total por mês`, async ({ browser }) => {
      const p = await nova(browser, largura);
      await p.goto(`/dashboard/imoveis/novo?draft=${ids.quatro}&etapa=revisao`, { waitUntil: "domcontentloaded" });
      await p.getByTestId("etapa-revisar").waitFor({ timeout: 30_000 });
      // A prévia do Passo 10 = o "Ver no tamanho real" (E1328) com a caixa da página pública (I3 regra final): o mesmo total
      // do mês, "Total por 4 meses" = 4 × o mês, a conta "4 × R$ 3.400" e a preparação numa linha à parte, fora do total.
      const cartao = await cartaoDoTamanhoReal(p, largura);
      // Asserção alterada (A20, 16/12): a caixa do anúncio (também no tamanho real da prévia) e a barra do celular dizem "Valor por N meses: R$ X" (o mesmo número, sem a palavra "Total").
      await expect(cartao.getByTestId("cartao-lateral-estadia")).toContainText("Valor por 4 meses:", { timeout: 30_000 });
      expect(reais(await cartao.getByTestId("total-por-mes").innerText())).toBe(MES_QUATRO);
      expect(reais(await cartao.getByTestId("total-mensal").locator('li[data-taxa="mensal"]').innerText())).toBe(QUATRO.mensal);
      expect(valorDoTotal(await cartao.getByTestId("cartao-lateral-estadia").innerText())).toBe(4 * MES_QUATRO);
      expect((await cartao.getByTestId("cartao-lateral-estadia-conta").innerText()).trim().replace(/\s*\n\s*/g, " ")).toMatch(new RegExp(String.raw`^4 × ${R}3\.400(,00)?$`));
      await expect(cartao.getByTestId("linha-limpezas-unicas")).toHaveText(new RegExp(String.raw`^Limpeza de entrada \(uma vez\): ${R}300(,00)?$`));
      expect(4 * MES_QUATRO + QUATRO.preparacao).toBe(TOTAL_QUATRO);
      expect(reais(await taxa(cartao, "preparacao").innerText())).toBe(QUATRO.preparacao);
      await cartao.scrollIntoViewIfNeeded();
      await p.screenshot({ path: `${SAIDA}/t708-previa-${largura}.png` });
      await p.context().close();
    });
  }

  test("2. publicado: Meus anúncios, cartão público e barra do celular com o mesmo total e a mesma linha das limpezas", async ({ browser }) => {
    await ajustar(ids.quatro!, { status: "active" });
    for (const largura of LARGURAS) {
      const p = await nova(browser, largura);
      const meus = await linhaMeusAnuncios(p, 4);
      // O mesmo total da página (sem a preparação) e a preparação na linha à parte.
      expect(meus.total).toBe(4 * MES_QUATRO);
      expect(meus.limpezas).toMatch(new RegExp(String.raw`^Limpeza de entrada \(uma vez\): ${R}300(,00)?$`));
      await meus.cartao.scrollIntoViewIfNeeded();
      await p.screenshot({ path: `${SAIDA}/t708-meus-anuncios-${largura}.png` });

      await p.goto(`/imoveis/${ids.quatro}`, { waitUntil: "domcontentloaded" });
      const pub = await lerPublica(p, 4, largura);
      expect(pub.total).toBe(4 * MES_QUATRO);
      expect(pub.conta).toMatch(new RegExp(String.raw`^4 × ${R}3\.400(,00)?$`));
      expect(pub.limpezas).toMatch(new RegExp(String.raw`^Limpeza de entrada \(uma vez\): ${R}300(,00)?$`));
      // Meus anúncios = a página: o mesmo total e a mesma linha das limpezas únicas; com elas, o número que o dono informou.
      expect(pub.total).toBe(meus.total);
      expect(pub.limpezas).toBe(meus.limpezas);
      expect(pub.total + reais(pub.limpezas)).toBe(TOTAL_QUATRO);
      // A preparação fica fora do Total por mês, na lista "Fora do total mensal", com o valor que está na conta.
      expect(pub.mes).toBe(MES_QUATRO);
      expect(reais(await taxa(pub.lateral, "preparacao").innerText())).toBe(QUATRO.preparacao);
      expect(4 * pub.mes).toBe(pub.total);
      if (pub.barra) expect(pub.barra).toEqual({ total: 4 * MES_QUATRO, mes: MES_QUATRO });
      await pub.lateral.scrollIntoViewIfNeeded();
      await p.screenshot({ path: `${SAIDA}/t708-publica-${largura}.png` });
      await p.context().close();
    }
  });

  test("3. dois pagamentos únicos (preparação + limpeza de saída), mínimo de 5 meses: o mesmo total (sem limpezas) e a mesma linha das limpezas nos três lugares", async ({ browser }) => {
    for (const largura of LARGURAS) {
      const p = await nova(browser, largura);
      const meus = await linhaMeusAnuncios(p, 5);
      expect(meus.total).toBe(5 * CINCO.mensal);
      expect(meus.limpezas).toMatch(new RegExp(String.raw`^Limpezas de entrada e saída \(uma vez\): ${R}550(,00)?$`));
      await meus.cartao.scrollIntoViewIfNeeded();
      await p.screenshot({ path: `${SAIDA}/t708-meus-anuncios-saida-${largura}.png` });

      await p.goto(`/imoveis/${ids.cinco}`, { waitUntil: "domcontentloaded" });
      const pub = await lerPublica(p, 5, largura);
      expect(pub.total).toBe(5 * CINCO.mensal);
      expect(pub.conta).toMatch(new RegExp(String.raw`^5 × ${R}2\.500(,00)?$`));
      expect(pub.limpezas).toMatch(new RegExp(String.raw`^Limpezas de entrada e saída \(uma vez\): ${R}550(,00)?$`));
      expect(pub.total).toBe(meus.total);
      expect(pub.limpezas).toBe(meus.limpezas);
      expect(pub.total + reais(pub.limpezas)).toBe(TOTAL_CINCO);
      // Nenhuma das duas limpezas no Total por mês; as duas em "Fora do total mensal", com os valores da conta.
      expect(pub.mes).toBe(CINCO.mensal);
      expect(reais(await taxa(pub.lateral, "preparacao").innerText())).toBe(CINCO.preparacao);
      expect(reais(await taxa(pub.lateral, "saida").innerText())).toBe(CINCO.saida);
      expect(5 * pub.mes).toBe(pub.total);
      if (pub.barra) expect(pub.barra).toEqual({ total: 5 * CINCO.mensal, mes: CINCO.mensal });
      await pub.lateral.scrollIntoViewIfNeeded();
      await p.screenshot({ path: `${SAIDA}/t708-publica-saida-${largura}.png` });
      await p.context().close();
    }
  });

  // L-77 (Pista C, 30/10), corrigida no #1606: antes, previa-tamanho-real.tsx chama <PriceCard> sem `meses`, então o cartão "como o morador vê" não
  // tem a linha "R$ X em N meses" nem a conta que a página pública (property-detail, meses = mesesDoCartao) mostra.
  test("4. tamanho real do Passo 10: o cartão mostra o mesmo 'Total por 4 meses' e a conta da página pública", async ({ browser }) => {
    const id = await prepararRascunho(ids.dono!, `Studio tamanho real ${sufixo}`, {
      monthlyPrice: String(QUATRO.mensal), condoFee: String(QUATRO.condominio), minPeriod: String(QUATRO.dias),
      utilitiesMode: "fixed", utilitiesEstimate: QUATRO.contas, prepFee: QUATRO.preparacao,
    });
    for (const largura of LARGURAS) {
      const p = await nova(browser, largura);
      await p.goto(`/dashboard/imoveis/novo?draft=${id}&etapa=revisao`, { waitUntil: "domcontentloaded" });
      await p.getByTestId("etapa-revisar").waitFor({ timeout: 30_000 });
      // Asserção alterada (I3 regra final) no caminho do Passo 10 (E1328): o cartão do tamanho real é o da página pública —
      // o mesmo "Total por 4 meses" (4 × o mês), a conta "4 × R$ 3.400" e a limpeza numa linha à parte.
      const cartao = await cartaoDoTamanhoReal(p, largura);
      // Asserção alterada (A20, 16/12): a caixa do anúncio (também no tamanho real da prévia) e a barra do celular dizem "Valor por N meses: R$ X" (o mesmo número, sem a palavra "Total").
      await expect(cartao.getByTestId("cartao-lateral-estadia")).toContainText("Valor por 4 meses:", { timeout: 15_000 });
      expect(valorDoTotal(await cartao.getByTestId("cartao-lateral-estadia").innerText())).toBe(4 * MES_QUATRO);
      expect((await cartao.getByTestId("cartao-lateral-estadia-conta").innerText()).trim().replace(/\s*\n\s*/g, " ")).toMatch(new RegExp(String.raw`^4 × ${R}3\.400(,00)?$`));
      await expect(cartao.getByTestId("linha-limpezas-unicas")).toHaveText(new RegExp(String.raw`^Limpeza de entrada \(uma vez\): ${R}300(,00)?$`));
      await p.context().close();
    }
  });
});
