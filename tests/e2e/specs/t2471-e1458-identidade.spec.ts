import { test, expect, type Page } from "@playwright/test";
import { NO_LABORATORIO, apagarContas, criarConta, entrar, novaSenha, novoSufixo } from "../fixtures/laboratorio";

/*
  T2471 — E1458 · B (mockup 56539943): confirmar a identidade, as 4 telas no laboratório (chave IDENTIDADE_CAF_ATIVO=on
  no servidor do laboratório; a captura é o passo hospedado da CAF, SIMULADO aqui: a Viva não recebe a foto).
   1. B1 porquê → B2 o documento (e "Voltar" volta ao B1) → B3 a selfie → B4 o selo, "Nome · confirmada hoje",
      "Vale por 12 meses", "Checagens regulares Em dia", e "Voltar" leva para onde a pessoa estava; ao recarregar, o selo;
   2. sem sessão, a tela manda entrar.
  A 390 e a 1280 px (uma conta por largura: a confirmação vale 12 meses), sem estouro horizontal, com as capturas.
*/
const senha = novaSenha();
const sufixo = novoSufixo();
const contas = {
  390: { email: `mor390.t2471.${sufixo}@lab.vivanomads.test`, nome: "Marina Costa", role: "tenant" as const },
  1280: { email: `mor1280.t2471.${sufixo}@lab.vivanomads.test`, nome: "Marina Costa", role: "tenant" as const },
};
const ids: string[] = [];
const CAPTURAS = process.env.CAPTURAS_E1458;

async function semEstouro(p: Page) {
  expect(await p.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
}
async function capturar(p: Page, nome: string, w: number) {
  if (CAPTURAS) await p.screenshot({ path: `${CAPTURAS}/${nome}-${w}.png`, fullPage: true, animations: "disabled" });
}

test.describe("T2471 — E1458: confirmar a identidade", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório.");
  test.describe.configure({ mode: "serial", timeout: 180_000 });

  test.beforeAll(async () => {
    ids.push(await criarConta(contas[390], senha), await criarConta(contas[1280], senha));
  });
  test.afterAll(async () => {
    await apagarContas(ids);
  });

  for (const w of [390, 1280] as const) {
    test(`1. a ${w} px: porquê, o documento, a selfie e o selo`, async ({ browser }) => {
      const p = await entrar(browser, contas[w].email, senha);
      await p.setViewportSize({ width: w, height: w === 390 ? 844 : 900 });
      const url = `/dashboard/identidade?voltar=${encodeURIComponent("/buscar")}`;
      await p.goto(url, { waitUntil: "domcontentloaded" });

      // B1
      const b1 = p.getByTestId("id-porque");
      await expect(b1).toBeVisible({ timeout: 30_000 });
      await expect(b1.getByRole("heading", { level: 1 })).toHaveText("Confirmar a identidade");
      await expect(p.getByTestId("id-contexto")).toHaveText("Marina Costa · leva cerca de 2 minutos");
      await expect(b1).toContainText("Os seus documentos não ficam na Viva.");
      await expect(p.getByTestId("id-voltar")).toHaveAttribute("href", "/buscar");
      // Um "Voltar" só: o do mockup (o painel não põe outro por cima).
      await expect(p.getByRole("main").getByRole("link", { name: "Voltar", exact: true })).toHaveCount(1);
      await semEstouro(p);
      await capturar(p, "b1-porque", w);

      // B2, e "Voltar" volta ao B1
      await p.getByTestId("id-comecar").click();
      await expect(p.getByTestId("id-documento")).toBeVisible();
      await expect(p.getByTestId("id-contexto")).toHaveText("Passo 1 de 2 · RG ou CNH");
      await p.getByTestId("id-voltar").click();
      await expect(p.getByTestId("id-porque")).toBeVisible();
      await p.getByTestId("id-comecar").click();
      const b2 = p.getByTestId("id-documento");
      await expect(b2).toBeVisible();
      await expect(p.getByTestId("id-moldura-documento")).toBeVisible();
      await semEstouro(p);
      await capturar(p, "b2-documento", w);

      // B3
      await p.getByTestId("id-tirar-documento").click();
      const b3 = p.getByTestId("id-selfie");
      await expect(b3).toBeVisible();
      await expect(p.getByTestId("id-contexto")).toHaveText("Passo 2 de 2 · prova de que é você");
      await expect(p.getByTestId("id-moldura-rosto")).toBeVisible();
      await semEstouro(p);
      await capturar(p, "b3-selfie", w);

      // B4: a CAF devolve o resultado; a Viva guarda só ele.
      await p.getByTestId("id-tirar-selfie").click();
      const b4 = p.getByTestId("id-confirmada");
      await expect(b4).toBeVisible({ timeout: 30_000 });
      await expect(b4.getByRole("heading", { level: 1 })).toHaveText("Identidade confirmada");
      await expect(p.getByTestId("id-contexto")).toHaveText("Marina Costa · confirmada hoje");
      await expect(p.getByTestId("id-linha-0")).toHaveText("Vale por12 meses");
      await expect(p.getByTestId("id-linha-1")).toHaveText("Checagens regulares" + "Em dia");
      await expect(p.getByTestId("id-voltar-fim")).toHaveAttribute("href", "/buscar");
      await semEstouro(p);
      await capturar(p, "b4-confirmada", w);

      // Recarregar: o selo, direto.
      await p.goto(url, { waitUntil: "domcontentloaded" });
      await expect(p.getByTestId("id-confirmada")).toBeVisible({ timeout: 30_000 });
      await p.context().close();
    });
  }

  test("2. sem sessão, a tela manda entrar", async ({ page }) => {
    await page.goto("/dashboard/identidade", { waitUntil: "domcontentloaded" });
    await expect(page).toHaveURL(/\/auth\?/, { timeout: 20_000 });
    await expect(page.getByTestId("id-porque")).toHaveCount(0);
  });
});
