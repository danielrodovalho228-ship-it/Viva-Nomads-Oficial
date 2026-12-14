import { test, expect, type Page } from "@playwright/test";
import { NO_LABORATORIO, adm, apagarContas, criarConta, criarImovelPronto, criarLead, entrar, novaSenha, novoSufixo } from "../fixtures/laboratorio";

/*
  T2498 — menu, tela 10 (mockup menu-destinos-celular.html, ramo mockups, aprovado pelo Daniel): Conta › Taxas e
  pagamentos. Um proprietário com um anúncio ativo, a chave Pix cadastrada e um contrato com a taxa gravada (R$ 410):
  a tela mostra o plano com a faixa de hoje, o pagamento da taxa por Pix, os recebimentos com a chave mascarada, a última
  taxa pelo número público do contrato, o caminho para os recibos e o extrato. O morador vê só o plano e a nota dele.
  A 390 e a 1280 px, sem estouro horizontal. Unitários: src/lib/conta/taxas-e-pagamentos.test.ts.
*/
const senha = novaSenha();
const sufixo = novoSufixo();
const dono = { email: `dono.t2498.${sufixo}@lab.vivanomads.test`, nome: "Paulo Mendes", role: "owner" as const };
const morador = { email: `morador.t2498.${sufixo}@lab.vivanomads.test`, nome: "Ana Ribeiro", role: "tenant" as const };
const ids: { dono?: string; morador?: string; imovel?: string; lead?: string; contrato?: string } = {};
const CAPTURAS = process.env.CAPTURAS_MENU;

async function semEstouro(p: Page) {
  expect(await p.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
}

test.describe("T2498 — menu tela 10: Taxas e pagamentos", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório.");
  test.describe.configure({ mode: "serial", timeout: 180_000 });

  test.beforeAll(async () => {
    ids.dono = await criarConta(dono, senha);
    ids.morador = await criarConta(morador, senha);
    ids.imovel = await criarImovelPronto(ids.dono, `Casa do Tibery ${sufixo}`, { ativo: true, preco: 3000 });
    ids.lead = await criarLead(ids.dono, ids.morador, ids.imovel, true);
    const agora = new Date().toISOString();
    const { data: c, error } = await adm()
      .from("contratos")
      .insert({ lead_id: ids.lead, property_id: ids.imovel, tenant_id: ids.morador, owner_plan: "essential", faixa: "temporada", prazo_total_dias: 60, aluguel_mensal: 3000, tamanho_bloco_meses: 2, comissao_percent: 0.12, comissao_valor: 410, qtd_ocupantes: 1, status: "concluido", encerrado_em: agora, assinado_proprietario_em: agora, assinado_inquilino_em: agora })
      .select("id")
      .single();
    if (error) throw error;
    ids.contrato = c.id as string;
    const { error: ep } = await adm().from("recebimento_pix").insert({ user_id: ids.dono, tipo: "email", chave: `paulo.mendes.${sufixo}@lab.vivanomads.test` });
    if (ep) throw ep;
  });
  test.afterAll(async () => {
    if (ids.contrato) await adm().from("contratos").delete().eq("id", ids.contrato);
    if (ids.dono) await adm().from("recebimento_pix").delete().eq("user_id", ids.dono);
    await apagarContas([ids.dono, ids.morador]);
  });

  for (const largura of [390, 1280] as const) {
    test(`${largura} px — o proprietário vê o plano, a taxa por Pix, os recebimentos, a última taxa, os recibos e o extrato`, async ({ browser }) => {
      const p = await entrar(browser, dono.email, senha);
      await p.setViewportSize({ width: largura, height: largura === 390 ? 844 : 900 });
      await p.goto("/dashboard/conta/taxas-e-pagamentos");
      await expect(p.getByRole("heading", { level: 1, name: "Taxas e pagamentos" }).filter({ visible: true })).toBeVisible({ timeout: 20_000 });
      await expect(p.getByTestId("taxas-plano")).toContainText("Anunciar é grátis.");
      // Asserção alterada (cura CD-2): a faixa é o negrito dentro do parágrafo do plano.
      await expect(p.getByTestId("taxas-plano")).toContainText(/Sua faixa hoje: \d+(,\d)?%/);
      await expect(p.getByTestId("taxas-faixa")).toHaveText(/^\d+(,\d)?%$/);
      await expect(p.getByTestId("taxas-pagamento-da-taxa")).toContainText("por Pix");
      // Asserção alterada (cura CD-3): sem a pílula; a linha leva o tom e o "Ver ›" à direita.
      await expect(p.getByTestId("taxas-recebimentos")).toHaveAttribute("data-tom", "ok");
      await expect(p.getByTestId("taxas-recebimentos-ver")).toHaveText("Ver ›");
      await expect(p.getByTestId("taxas-recebimentos")).toContainText("Chave Pix");
      await expect(p.getByTestId("taxas-recebimentos-ver")).toHaveAttribute("href", "/dashboard/conta/pagamentos");
      await expect(p.getByTestId("taxas-ultima")).toContainText(`contrato VN-CT-${ids.contrato!.slice(0, 8).toUpperCase()}`);
      await expect(p.getByTestId("taxas-ultima-valor")).toHaveText("R$ 410");
      await expect(p.getByTestId("taxas-recibos").getByRole("link")).toHaveAttribute("href", "/dashboard/recibos");
      await expect(p.getByTestId("taxas-recibos")).toHaveText("Os recibos de aluguel e os documentos ficam em Contratos e dinheiro › Recibos e documentos."); // cura CD-4
      await expect(p.getByTestId("taxas-extrato")).toHaveAttribute("href", "/dashboard/ganhos");
      await semEstouro(p);
      if (CAPTURAS) await p.screenshot({ path: `${CAPTURAS}/tela-10-${largura}.png`, fullPage: true, animations: "disabled" });
      await p.context().close();
    });
  }

  test("390 px — o morador vê o plano e a nota dele, sem a taxa nem os recebimentos do proprietário", async ({ browser }) => {
    const p = await entrar(browser, morador.email, senha);
    await p.setViewportSize({ width: 390, height: 844 });
    await p.goto("/dashboard/conta/taxas-e-pagamentos");
    await expect(p.getByRole("heading", { level: 1, name: "Taxas e pagamentos" }).filter({ visible: true })).toBeVisible({ timeout: 20_000 });
    await expect(p.getByTestId("taxas-plano")).toContainText("Anunciar é grátis.");
    await expect(p.getByTestId("taxas-morador")).toBeVisible();
    await expect(p.getByTestId("taxas-faixa")).toHaveCount(0);
    await expect(p.getByTestId("taxas-recebimentos")).toHaveCount(0);
    await expect(p.getByTestId("taxas-ultima")).toHaveCount(0);
    await semEstouro(p);
    await p.context().close();
  });
});
