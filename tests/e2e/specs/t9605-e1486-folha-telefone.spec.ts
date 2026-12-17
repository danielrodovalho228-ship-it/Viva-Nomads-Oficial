import { test, expect, type Page } from "@playwright/test";
import { preencherPeriodoDaProposta } from "../fixtures/periodo-proposta";
import { NO_LABORATORIO, adm, apagarContas, criarConta, criarImovelPronto, entrar, novaSenha, novoSufixo } from "../fixtures/laboratorio";

/*
  T9605 — E1486 peça 7 (mockup mockups-perfil-degraus-telefone.html, ecrãs 2 e 3): a folha do telefone dentro do Pedir para
  morar, sem ir à Conta. No laboratório (SMS simulado) a folha só sobe quando o ensaio a pede (chave
  viva:lab-folha-telefone): o simulado não é o fornecedor ligado, e "até lá, nada disto bloqueia ninguém".
    1. código: a folha com o número da conta, o código simulado, "Confirmar e continuar" → a candidatura segue;
    2. em breve: a folha diz que o número fica guardado, "Continuar" → segue; no pedido seguinte não volta;
    3. sem ensaio: a candidatura segue direto, sem folha (as outras E2E não mudam).
*/
const SAIDA = "tests/laboratorio/saida";
const senha = novaSenha();
const sufixo = novoSufixo();
const dono = { email: `dono.t9605.${sufixo}@lab.vivanomads.test`, nome: "Dora Folha", role: "owner" as const };
const morCodigo = { email: `morc.t9605.${sufixo}@lab.vivanomads.test`, nome: "Caio Codigo", role: "tenant" as const };
const morBreve = { email: `morb.t9605.${sufixo}@lab.vivanomads.test`, nome: "Bia Embreve", role: "tenant" as const };
const morSem = { email: `mors.t9605.${sufixo}@lab.vivanomads.test`, nome: "Sol Semfolha", role: "tenant" as const };
const ids: Record<string, string | undefined> = {};
// Um número só desta conta: o TELEFONE_LAB comum pode estar confirmado noutra conta e o envio recusaria.
const numero = () => `(34) 99${String(Math.floor(Math.random() * 900) + 100)}-${String(Math.floor(Math.random() * 9000) + 1000)}`;

async function pedirParaMorar(page: Page, imovel: string) {
  await page.goto(`/imoveis/${imovel}`, { waitUntil: "networkidle" });
  await page.getByTestId("barra-fixa-imovel").getByRole("button", { name: "Pedir para morar", exact: true }).click();
  const passo = page.getByTestId("solicitacao-passo");
  await expect(passo).toBeVisible();
  await preencherPeriodoDaProposta(passo);
  await passo.getByRole("button", { name: "Continuar" }).click();
  await passo.getByRole("button", { name: "Continuar" }).click();
  await passo.getByRole("button", { name: "Enviar candidatura" }).click();
}

async function leads(tenantId: string): Promise<number> {
  const { count, error } = await adm().from("leads").select("id", { count: "exact", head: true }).eq("tenant_id", tenantId);
  expect(error).toBeNull();
  return count ?? 0;
}

test.describe("T9605 — E1486 peça 7: a folha do telefone dentro do Pedir para morar", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório (SMS simulado).");
  test.describe.configure({ mode: "serial", timeout: 150_000 });

  const fones: Record<string, string> = {};
  test.beforeAll(async () => {
    ids.dono = await criarConta(dono, senha);
    ids.imovel = await criarImovelPronto(ids.dono, `Studio Folha ${sufixo}`, { ativo: true });
    ids.imovel2 = await criarImovelPronto(ids.dono, `Loft Folha ${sufixo}`, { ativo: true });
    for (const [k, c] of [["codigo", morCodigo], ["breve", morBreve], ["sem", morSem]] as const) {
      ids[k] = await criarConta(c, senha);
      fones[k] = numero();
      const { error } = await adm().from("profiles").update({ phone: fones[k] }).eq("id", ids[k]!);
      expect(error).toBeNull();
    }
  });
  test.afterAll(async () => {
    for (const k of ["codigo", "breve", "sem"]) if (ids[k]) await adm().from("telefone_verificacao").delete().eq("user_id", ids[k]!);
    await apagarContas([ids.codigo, ids.breve, ids.sem, ids.dono]);
  });

  test("1. código: a folha com o número da conta; o código certo confirma e a candidatura segue", async ({ browser }) => {
    const p = await entrar(browser, morCodigo.email, senha);
    await p.setViewportSize({ width: 390, height: 844 });
    await p.addInitScript(() => window.localStorage.setItem("viva:lab-folha-telefone", "codigo"));
    await pedirParaMorar(p, ids.imovel!);
    const folha = p.getByTestId("folha-telefone-codigo");
    await expect(folha).toBeVisible({ timeout: 20_000 });
    await expect(p.getByTestId("folha-telefone")).toContainText("Verifique o seu telefone");
    await expect(folha).toContainText(`Enviámos um código de 6 dígitos por SMS para ${fones.codigo}. Escreva o código para continuar a candidatura.`);
    await expect(folha.getByTestId("folha-telefone-reenviar")).toContainText(/Não chegou\? Reenviar em \d:\d\d/);
    await expect(folha).toContainText("Trocar o número");
    expect(await leads(ids.codigo!), "nada enviado antes do código").toBe(0);
    await p.screenshot({ path: `${SAIDA}/t9605-folha-codigo-390.png`, animations: "disabled" });
    await folha.getByTestId("folha-telefone-campo").fill("123456");
    await folha.getByTestId("folha-telefone-confirmar").click();
    await expect(p.getByText("Candidatura enviada").first()).toBeVisible({ timeout: 20_000 });
    await expect(folha).toHaveCount(0);
    expect(await leads(ids.codigo!)).toBe(1);
    await p.context().close();
  });

  test("2. em breve: o número fica guardado e a candidatura segue; no pedido seguinte a folha não volta", async ({ browser }) => {
    const p = await entrar(browser, morBreve.email, senha);
    await p.setViewportSize({ width: 390, height: 844 });
    await p.addInitScript(() => window.localStorage.setItem("viva:lab-folha-telefone", "em-breve"));
    await pedirParaMorar(p, ids.imovel!);
    const folha = p.getByTestId("folha-telefone-em-breve");
    await expect(folha).toBeVisible({ timeout: 20_000 });
    await expect(p.getByTestId("folha-telefone")).toContainText("Verificação de telefone em breve");
    await expect(folha).toContainText(`Por agora, o seu número ${fones.breve} fica guardado e a candidatura continua normalmente.`);
    await expect(folha).toContainText("Nunca no cadastro inicial.");
    await p.screenshot({ path: `${SAIDA}/t9605-folha-em-breve-390.png`, animations: "disabled" });
    await folha.getByTestId("folha-telefone-continuar").click();
    await expect(p.getByText("Candidatura enviada").first()).toBeVisible({ timeout: 20_000 });
    expect(await leads(ids.breve!)).toBe(1);
    await pedirParaMorar(p, ids.imovel2!);
    await expect(p.getByText("Candidatura enviada").first()).toBeVisible({ timeout: 20_000 });
    await expect(p.getByTestId("folha-telefone")).toHaveCount(0);
    expect(await leads(ids.breve!)).toBe(2);
    await p.context().close();
  });

  test("3. sem ensaio (o laboratório de sempre): a candidatura segue direto, sem folha", async ({ browser }) => {
    const p = await entrar(browser, morSem.email, senha);
    await p.setViewportSize({ width: 390, height: 844 });
    await pedirParaMorar(p, ids.imovel!);
    await expect(p.getByText("Candidatura enviada").first()).toBeVisible({ timeout: 20_000 });
    await expect(p.getByTestId("folha-telefone")).toHaveCount(0);
    expect(await leads(ids.sem!)).toBe(1);
    await p.context().close();
  });
});
