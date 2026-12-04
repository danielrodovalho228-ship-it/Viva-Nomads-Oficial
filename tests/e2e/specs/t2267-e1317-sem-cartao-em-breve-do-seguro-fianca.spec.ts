import { test, expect, type Browser, type Page } from "@playwright/test";
import { REGRA_CAUCAO } from "../../../src/lib/caucao-regra";
import { NO_LABORATORIO, adm, apagarContas, criarConta, criarImovelPronto, entrar, novaSenha, novoSufixo } from "../fixtures/laboratorio";

/*
  T2267 — E1317 (decisão do coordenador de 04/12, ORDEM-DUET-1858): com a flag do seguro-fiança desligada (a do
  laboratório), a etapa da garantia do Fechamento não desenha o cartão do seguro-fiança — nem desativado, nem com o
  "Disponível em breve — via parceiro" — em estadias de 90–180 dias nem abaixo de 90 dias. A caução está e é escolhível.
  A frase acima dos cartões é uma só, "A garantia é a caução: {REGRA_CAUCAO}.", e a etapa não nomeia o seguro-fiança
  (ORDEM-DUET-1861).
  (Com a flag ligada, o cartão aparece escolhível: provado na unidade, src/lib/e1317-seguro-fianca-escondido.test.ts — o
  laboratório corre com a flag desligada.) Laboratório; 1280 px.
*/
const emDias = (d: number) => new Date(Date.now() + d * 86_400_000).toISOString().slice(0, 10);
const senha = novaSenha();
const sufixo = novoSufixo();
const dono = { email: `dono.t2267.${sufixo}@lab.vivanomads.test`, nome: "Dora Garantia Sobrenome", role: "owner" as const };
const inq = { email: `inq.t2267.${sufixo}@lab.vivanomads.test`, nome: "Iris Garantia Sobrenome", role: "tenant" as const };
const ids: Record<string, string> = {};
const PRAZOS = { longo: 120, curto: 60 } as const;

async function naGarantia(browser: Browser, lead: string): Promise<Page> {
  const page = await entrar(browser, dono.email, senha);
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto(`/dashboard/fechamento?c=${lead}`, { waitUntil: "domcontentloaded" });
  await expect(page.getByRole("heading", { name: "Candidatura e verificação" })).toBeVisible({ timeout: 30_000 });
  const continuar = page.getByRole("button", { name: /continuar/i });
  const verificar = page.getByRole("button", { name: /^Verificar identidade$/ });
  if (await verificar.isVisible().catch(() => false)) await verificar.click();
  await expect(continuar).toBeEnabled({ timeout: 20_000 });
  await continuar.click();
  await expect(page.getByRole("radiogroup", { name: "Garantia locatícia" })).toBeVisible({ timeout: 15_000 });
  return page;
}

test.describe("T2267 — E1317: sem o cartão 'Em breve' do seguro-fiança com a flag desligada", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório.");
  test.describe.configure({ mode: "serial" });
  test.setTimeout(180_000);

  test.beforeAll(async () => {
    ids.dono = await criarConta(dono, senha);
    ids.inq = await criarConta(inq, senha);
    await adm().from("profiles").update({ is_teste: true }).in("id", [ids.dono, ids.inq]);
    ids.imovel = await criarImovelPronto(ids.dono, `[TESTE QA] Studio garantia ${sufixo}`, { ativo: true, preco: 2800 });
    const { error: e1 } = await adm().from("properties").update({ min_period_days: 30, max_period_days: 180 }).eq("id", ids.imovel);
    if (e1) throw e1;
    for (const [chave, dias] of Object.entries(PRAZOS)) {
      const { data, error } = await adm()
        .from("leads")
        .insert({ owner_id: ids.dono, tenant_id: ids.inq, property_id: ids.imovel, status: "accepted", inicio_desejado: emDias(30), fim_desejado: emDias(30 + dias) })
        .select("id")
        .single();
      if (error) throw error;
      ids[chave] = data.id as string;
    }
  });

  test.afterAll(async () => {
    const leads = [ids.longo, ids.curto].filter(Boolean);
    if (leads.length) {
      await adm().from("cobrancas_fechamento").delete().in("lead_id", leads);
      await adm().from("contratos").delete().in("lead_id", leads);
    }
    if (ids.imovel) await adm().from("messages").delete().eq("property_id", ids.imovel);
    await adm().from("tenant_verifications").delete().in("tenant_id", [ids.dono, ids.inq].filter(Boolean) as string[]);
    await apagarContas([ids.dono, ids.inq]);
  });

  for (const [chave, dias] of Object.entries(PRAZOS)) {
    test(`${dias} dias: só a caução, escolhível; nenhum cartão do seguro-fiança no DOM`, async ({ browser }) => {
      const page = await naGarantia(browser, ids[chave]);
      const grupo = page.getByRole("radiogroup", { name: "Garantia locatícia" });
      await expect(grupo.getByRole("radio")).toHaveCount(1);
      const caucao = grupo.getByRole("radio", { name: /Caução/ });
      await expect(caucao).toBeEnabled();
      await caucao.click();
      await expect(caucao).toHaveAttribute("aria-checked", "true");
      await expect(grupo.getByText(/Seguro-fiança/)).toHaveCount(0);
      await expect(page.getByText("Disponível em breve — via parceiro. Por ora, escolha caução.")).toHaveCount(0);
      await expect(grupo.locator('[aria-disabled="true"]')).toHaveCount(0);
      await expect(page.getByText(`A garantia é a caução: ${REGRA_CAUCAO}.`, { exact: true })).toBeVisible();
      // O bloco de abertura da etapa (título + explicação + frase) não nomeia o seguro-fiança. ("Sua proteção" fica
      // para a revisão de promessas do E1303.)
      const abertura = page.locator("div", { has: page.getByRole("heading", { name: "Escolha como garantir o aluguel" }) }).last();
      await expect(abertura).toContainText(`A garantia é a caução: ${REGRA_CAUCAO}.`);
      await expect(abertura).not.toContainText(/seguro-fiança/i);
      await page.context().close();
    });
  }
});
