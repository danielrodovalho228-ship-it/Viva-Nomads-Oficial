import { test, expect, type Browser } from "@playwright/test";
import { NO_LABORATORIO, adm, apagarContas, criarConta, entrar, novaSenha, novoSufixo } from "../fixtures/laboratorio";

/*
  T2467 — Minha conta F2, identidade e confiança (mockup minha-conta, telas 3 e 10 a 13). Uma moradora NOVA percorre os
  estados de verdade, pelas duas fontes únicas (o laudo mais recente em tenant_verifications):
   1. por confirmar: a porta no menu e no topo, o cartão, os contactos e "Confirmar a minha identidade" (a porta de hoje);
   2. em análise: um envio sem resultado → título próprio, sem botão, com "Falar com a Viva";
   3. confirmada: um laudo válido → "Confirmada", com a validade, sem botão;
   4. expirada: um laudo vencido mais novo → "Expirada" e "Renovar a identidade".
  Em todas: o rodapé do que a Viva guarda.
*/
const senha = novaSenha();
const sufixo = novoSufixo();
const morador = { email: `mor.ident.${sufixo}@lab.vivanomads.test`, nome: "Marina Identidade", role: "tenant" as const };
const ids: string[] = [];

async function abrir(browser: Browser) {
  const p = await entrar(browser, morador.email, senha);
  await p.setViewportSize({ width: 390, height: 844 });
  await p.goto("/dashboard/conta/identidade", { waitUntil: "domcontentloaded" });
  await expect(p.getByTestId("identidade-confianca")).toBeVisible({ timeout: 30_000 });
  await expect(p.getByTestId("identidade-guarda")).toContainText("não as fotos do documento nem a selfie");
  return p;
}

test.describe("T2467 — Minha conta F2: identidade e confiança", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório.");
  test.describe.configure({ mode: "serial", timeout: 150_000 });
  test.beforeAll(async () => {
    ids.push(await criarConta(morador, senha));
  });
  test.afterAll(async () => {
    await apagarContas(ids);
  });

  test("1. por confirmar: as portas, o cartão, os contactos e a confirmação pela porta de hoje", async ({ browser }) => {
    const p = await entrar(browser, morador.email, senha);
    await p.setViewportSize({ width: 390, height: 844 });
    await p.goto("/dashboard/conta", { waitUntil: "domcontentloaded" });
    await expect(p.getByTestId("conta-menu").getByRole("link", { name: /Identidade e confiança/ })).toHaveAttribute("href", "/dashboard/conta/identidade", { timeout: 30_000 });
    const q = await abrir(browser);
    await expect(q.getByTestId("identidade-confianca")).toHaveAttribute("data-tela", "por_confirmar");
    await expect(q.getByTestId("identidade-cartao")).toContainText("Por confirmar");
    await expect(q.getByTestId("identidade-contato").filter({ hasText: morador.email })).toContainText("E-mail verificado");
    await expect(q.getByTestId("identidade-confirmar")).toHaveAttribute("href", "/dashboard/verificacao");
  });

  test("2. em análise: o envio sem resultado", async ({ browser }) => {
    await adm().from("tenant_verifications").insert({ tenant_id: ids[0], caf_result: null });
    const p = await abrir(browser);
    await expect(p.getByTestId("identidade-confianca")).toHaveAttribute("data-tela", "em_analise");
    await expect(p.getByRole("heading", { name: "Identidade em análise" })).toBeVisible();
    await expect(p.getByTestId("identidade-confirmar")).toHaveCount(0);
    await expect(p.getByTestId("identidade-falar").getByRole("link")).toHaveAttribute("href", "/ajuda/fale-com-a-viva");
  });

  test("3. confirmada: o laudo válido, com a validade", async ({ browser }) => {
    await adm()
      .from("tenant_verifications")
      .insert({ tenant_id: ids[0], caf_result: { identity: true, document: true, liveness: true, light: "green", simulado: true }, traffic_light: "green", valid_until: new Date(Date.now() + 365 * 86_400_000).toISOString() });
    const p = await abrir(browser);
    await expect(p.getByTestId("identidade-confianca")).toHaveAttribute("data-tela", "confirmada");
    await expect(p.getByTestId("identidade-cartao")).toContainText("Confirmada");
    await expect(p.getByTestId("identidade-cartao")).toContainText("Vale 12 meses, até");
    await expect(p.getByTestId("identidade-confirmar")).toHaveCount(0);
  });

  test("4. expirada: o laudo vencido mais novo", async ({ browser }) => {
    await adm()
      .from("tenant_verifications")
      .insert({ tenant_id: ids[0], caf_result: { identity: true, document: true, liveness: true, light: "green", simulado: true }, traffic_light: "green", valid_until: new Date(Date.now() - 2 * 86_400_000).toISOString() });
    const p = await abrir(browser);
    await expect(p.getByTestId("identidade-confianca")).toHaveAttribute("data-tela", "expirada");
    await expect(p.getByTestId("identidade-cartao")).toContainText("Expirada");
    await expect(p.getByTestId("identidade-confirmar")).toHaveText("Renovar a identidade");
  });
});
