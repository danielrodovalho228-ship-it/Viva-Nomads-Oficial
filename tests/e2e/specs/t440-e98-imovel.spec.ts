import { test, expect } from "@playwright/test";
import { abrirAbreFecha } from "../fixtures/abre-fecha";
import { NO_LABORATORIO, adm, apagarContas, criarConta, criarImovelPronto, novaSenha, novoSufixo } from "../fixtures/laboratorio";

/*
  T440 — E98-A, página do imóvel. Só no laboratório.
   1. JSON-LD: o preço da oferta é o TOTAL do mês (2.900 + 220 de condomínio + 220 de contas fixas = 3.340), por mês,
      com "Valor do mês com condomínio e contas fixas incluídos". E1326 (PR 4362): a marcação passou a @graph (Offer →
      imóvel pelo @id → trilha); o Offer é lido como o nó do grafo, não como "offers" dentro do imóvel.
   2. "Bom saber" com as 4 linhas (cancelamento, regras, segurança, manutenção); cada uma abre o detalhe. A manutenção
      não fica mais solta embaixo do bloco.
  Em 390 e 1280 px, com prints.
*/
const senha = novaSenha();
const sufixo = novoSufixo();
const dono = { email: `dono.e98.${sufixo}@lab.vivanomads.test`, nome: "Rita Premium", role: "owner" as const };
const ids: { dono?: string; imovel?: string } = {};
const SAIDA = "tests/laboratorio/saida";

test.describe("T440 — E98-A: total do mês no JSON-LD e Bom saber completo", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório (banco local + chave de serviço).");
  test.describe.configure({ mode: "serial", timeout: 120_000 });

  test.beforeAll(async () => {
    ids.dono = await criarConta(dono, senha);
    ids.imovel = await criarImovelPronto(ids.dono, `Premium E98 ${sufixo}`, { ativo: true, preco: 2900 });
    const { error } = await adm()
      .from("properties")
      .update({ condo_fee: 220, utilities_mode: "fixed", utilities_estimate: 220, limpeza_estadia: null })
      .eq("id", ids.imovel);
    if (error) throw error;
  });

  test.afterAll(async () => {
    await apagarContas([ids.dono]);
  });

  test("as linhas do Bom saber vêm no HTML do servidor (antes de qualquer JavaScript)", async ({ request }) => {
    const html = await (await request.get(`/imoveis/${ids.imovel}`)).text();
    // Asserção alterada (E1454 fatia 1, 12/12): os temas são caução e pagamento, cancelamento, segurança e manutenção (as
    // regras da casa vivem só em "Regras da estadia").
    for (const c of ["caucao", "cancelamento", "seguranca", "manutencao"]) expect(html).toContain(`data-testid="bom-saber-${c}"`);
    // Asserções alteradas (E1351): sem o resumo curto; o detalhe completo vem aberto, também no HTML do servidor.
    // E1454 fatia 2: o tema começa fechado no botão, mas o detalhe continua no HTML do servidor (só escondido).
    expect(html).toContain("Antes da assinatura, nada é cobrado.");
  });

  for (const w of [390, 1280] as const) {
    test(`a ${w} px: JSON-LD com o total do mês e Bom saber com 4 linhas`, async ({ browser }) => {
      const ctx = await browser.newContext({ viewport: { width: w, height: w === 390 ? 844 : 900 } });
      const page = await ctx.newPage();
      await page.goto(`/imoveis/${ids.imovel}`, { waitUntil: "domcontentloaded" });

      // 1. JSON-LD do anúncio.
      const ld = await page.locator('script[type="application/ld+json"]').allTextContents();
      const grafo = ld.map((t) => JSON.parse(t)).flatMap((j) => j["@graph"] ?? [j]);
      // E1326 (PR 4362): a marcação é um @graph — o Offer é um nó próprio e aponta para o nó do imóvel pelo @id.
      const oferta = grafo.find((n) => n["@type"] === "Offer");
      expect(oferta, "o @graph do anúncio tem o nó Offer").toBeTruthy();
      const imovel = grafo.find((n) => n["@id"] === oferta.itemOffered?.["@id"]);
      expect(imovel, "o itemOffered do Offer aponta para o nó do imóvel no mesmo @graph").toBeTruthy();
      expect(["Apartment", "House", "Accommodation"]).toContain(imovel["@type"]);
      expect(oferta.priceCurrency).toBe("BRL");
      expect(oferta.price).toBe(3340);
      expect(oferta.priceSpecification.price).toBe(3340);
      expect(oferta.priceSpecification.unitCode).toBe("MON");
      expect(oferta.description).toBe("Valor do mês com condomínio e contas fixas incluídos");

      // 2. Bom saber.
      const bloco = page.getByTestId("bom-saber");
      await expect(bloco).toBeVisible({ timeout: 30_000 });
      // Asserção alterada (E1454 fatia 1, 12/12): caução e pagamento no lugar das regras (que vivem em "Regras da estadia").
      for (const c of ["caucao", "cancelamento", "seguranca", "manutencao"]) await expect(bloco.getByTestId(`bom-saber-${c}`)).toBeVisible();
      await expect(bloco.getByTestId("bom-saber-manutencao")).toContainText("Urgente (sem água, sem luz, vazamento): resposta em até 4 h, solução provisória em até 24 h"); // E817
      await expect(page.getByTestId("compromisso-manutencao")).toHaveCount(0);
      await bloco.scrollIntoViewIfNeeded();
      await page.screenshot({ path: `${SAIDA}/t440-bom-saber-${w}.png` });

      // Asserções alteradas (E1351): a linha "Manutenção" já está aberta na página, sem janela.
      // Asserção alterada (E1454 fatia 2, 12/12): começa fechada na frase-resumo; um toque abre o detalhe ali mesmo.
      const folha = bloco.getByTestId("bom-saber-manutencao");
      await abrirAbreFecha(page.getByTestId("bom-saber-manutencao-botao"));
      await expect(folha.getByText("Quem resolve é o proprietário", { exact: false })).toBeVisible();
      await expect(page.getByRole("dialog")).toHaveCount(0);
      // E817: a régua única — os dois prazos de cada prioridade, quem resolve e o que acontece no atraso.
      await expect(folha).toContainText("resposta em até 24 h e solução em até 72 h");
      await expect(folha).toContainText("resposta em até 72 h e solução em até 7 dias");
      await expect(folha).toContainText("Quem resolve é o proprietário");
      await page.screenshot({ path: `${SAIDA}/t440-bom-saber-manutencao-${w}.png` });
      await ctx.close();
    });
  }
});
