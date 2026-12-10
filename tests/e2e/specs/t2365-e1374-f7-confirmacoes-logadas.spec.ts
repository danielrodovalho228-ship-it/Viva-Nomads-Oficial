import { test, expect, type Page } from "@playwright/test";
import { NO_LABORATORIO, adm, apagarContas, criarConta, criarImovelPronto, criarLead, entrarNaPagina, novaSenha, novoSufixo, tornarContratoVigente } from "../fixtures/laboratorio";

/*
  T2365 — E1374, fornada 7: as confirmações do lado logado com o desenho da família da Viva. Só no laboratório (precisa
  de sessão e de contrato). A 390 e 1280:
    • /dashboard/verificacao, conta de teste: depois da verificação simulada aprovada, o laudo mostra o "confirmado"
      (80×60) no lugar do selo de linha, antes do título, sem rolagem lateral;
    • /dashboard/estadia/[id]/confirmada: com foto do anúncio, a foto e nenhum desenho; sem foto, as "chaves" (192×140)
      no lugar dela, antes do nome do imóvel.
  A confirmação "Qualificação salva" do /qualificar (e o ícone que fica dentro do assistente de cadastro) é cobrada pela
  trava src/lib/e1374-f7-confirmacoes-logadas.test.ts.
*/
const senha = novaSenha();
const sufixo = novoSufixo();
const dono = { email: `dono.f7.${sufixo}@lab.vivanomads.test`, nome: "Dora Confirma", role: "owner" as const };
const inq = { email: `morador.f7.${sufixo}@lab.vivanomads.test`, nome: "Mauro Confirma", role: "tenant" as const };
const ids: { dono?: string; inq?: string; casa?: string; contrato?: string } = {};

async function semRolagemLateral(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(1);
}

test.describe("T2365 — E1374 fornada 7: confirmações logadas com o desenho da família", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório.");
  test.describe.configure({ mode: "serial", timeout: 180_000 });

  test.beforeAll(async () => {
    ids.dono = await criarConta(dono, senha);
    ids.inq = await criarConta(inq, senha);
    // A verificação simulada é de conta de teste (is_teste).
    { const { error } = await adm().from("profiles").update({ is_teste: true }).eq("id", ids.inq); if (error) throw error; }
    ids.casa = await criarImovelPronto(ids.dono, `Casa confirmada ${sufixo}`, { ativo: true });
    const lead = await criarLead(ids.dono, ids.inq, ids.casa, true);
    const { data, error } = await adm()
      .from("contratos")
      .insert({ property_id: ids.casa, tenant_id: ids.inq, lead_id: lead, owner_plan: "pro", faixa: "temporada", prazo_total_dias: 60, aluguel_mensal: 3200, tamanho_bloco_meses: 2, comissao_percent: 0.08, comissao_valor: 512, qtd_ocupantes: 1, status: "ativo", garantia: "caucao" })
      .select("id")
      .single();
    if (error) throw error;
    ids.contrato = data.id as string;
    await tornarContratoVigente(ids.contrato, ids.dono, 3200);
  });
  test.afterAll(async () => {
    if (ids.contrato) await adm().from("contratos").delete().eq("id", ids.contrato);
    await apagarContas([ids.inq, ids.dono]);
  });

  test("verificação de teste aprovada: o 'confirmado' no laudo, a 390 e 1280", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 900 });
    await entrarNaPagina(page, inq.email, senha);
    await page.goto("/dashboard/verificacao", { waitUntil: "networkidle" });
    await page.getByTestId("verificacao-teste-verificar").click();
    const laudo = page.getByTestId("verificacao-teste-laudo");
    await expect(laudo).toBeVisible({ timeout: 20_000 });
    for (const largura of [390, 1280] as const) {
      await page.setViewportSize({ width: largura, height: 900 });
      if (largura === 1280) await page.reload({ waitUntil: "networkidle" });
      const desenho = laudo.locator('svg[data-ilustracao="confirmado"]');
      await expect(desenho, `${largura}: o "confirmado" no laudo`).toBeVisible({ timeout: 20_000 });
      expect(await page.locator("main svg[data-ilustracao]").count(), `${largura}: um desenho só`).toBe(1);
      const c = (await desenho.boundingBox())!;
      expect([Math.round(c.width), Math.round(c.height)], `${largura}: 80×60`).toEqual([80, 60]);
      const titulo = (await laudo.locator("h2").boundingBox())!;
      if (largura === 1280) expect(c.x + c.width, "o desenho à esquerda do título").toBeLessThanOrEqual(titulo.x);
      else expect(c.x + c.width <= titulo.x || c.y + c.height <= titulo.y, "o desenho antes do título").toBe(true);
      await semRolagemLateral(page);
      await page.screenshot({ path: `tests/laboratorio/saida/t2365-verificacao-${largura}.png` });
    }
  });

  test("estadia confirmada: com foto, a foto; sem foto, as 'chaves', a 390 e 1280", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 900 });
    await entrarNaPagina(page, inq.email, senha);
    const rota = `/dashboard/estadia/${ids.contrato}/confirmada`;
    await page.goto(rota, { waitUntil: "networkidle" });
    await expect(page.getByTestId("confirmada-foto")).toBeVisible({ timeout: 20_000 });
    await expect(page.getByTestId("confirmada-desenho"), "com foto, nenhum desenho").toHaveCount(0);
    expect(await page.locator("main svg[data-ilustracao]").count()).toBe(0);

    { const { error } = await adm().from("property_photos").delete().eq("property_id", ids.casa!); if (error) throw error; }
    for (const largura of [390, 1280] as const) {
      await page.setViewportSize({ width: largura, height: 900 });
      await page.goto(rota, { waitUntil: "networkidle" });
      await expect(page.getByTestId("confirmada-foto")).toHaveCount(0);
      const desenho = page.getByTestId("confirmada-desenho").locator('svg[data-ilustracao="chaves"]');
      await expect(desenho, `${largura}: as "chaves" sem foto`).toBeVisible({ timeout: 20_000 });
      expect(await page.locator("main svg[data-ilustracao]").count(), `${largura}: um desenho só`).toBe(1);
      const c = (await desenho.boundingBox())!;
      expect([Math.round(c.width), Math.round(c.height)], `${largura}: 192×140`).toEqual([192, 140]);
      const nome = (await page.getByTestId("confirmada-imovel").boundingBox())!;
      expect(c.y + c.height, "o desenho antes do nome do imóvel").toBeLessThanOrEqual(nome.y);
      await semRolagemLateral(page);
      await page.screenshot({ path: `tests/laboratorio/saida/t2365-confirmada-${largura}.png` });
    }
  });
});
