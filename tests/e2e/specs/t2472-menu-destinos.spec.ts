import { test, expect, type Page } from "@playwright/test";
import { NO_LABORATORIO, apagarContas, criarConta, entrar, novaSenha, novoSufixo } from "../fixtures/laboratorio";

/*
  T2472 — destinos do menu (mockup menu-destinos-celular.html, aprovado pelo Daniel, 12/12/2026), tela 14: a entrada do
  "Anuncie o seu imóvel".
   1. a entrada (para onde o item "Anuncie o seu imóvel" do menu leva) tem "Como é o cadastro", "Quanto custa", um "Voltar" (o do painel) e UM primário, "Começar o cadastro";
   2. "Começar o cadastro" cai direto no passo 1 (etapa=tipo), sem a Qualificação antes, e o ?novo sai da URL.
  A 390 e a 1280 px, sem estouro horizontal, com as capturas.
*/
const senha = novaSenha();
const sufixo = novoSufixo();
const conta = { email: `dono.t2472.${sufixo}@lab.vivanomads.test`, nome: "Paulo Mendes", role: "owner" as const };
const ids: string[] = [];
const CAPTURAS = process.env.CAPTURAS_MENU;

async function semEstouro(p: Page) {
  expect(await p.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
}
async function capturar(p: Page, nome: string, w: number) {
  if (CAPTURAS) await p.screenshot({ path: `${CAPTURAS}/${nome}-${w}.png`, fullPage: true, animations: "disabled" });
}

test.describe("T2472 — menu tela 14: a entrada do Anuncie", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório.");
  test.describe.configure({ mode: "serial", timeout: 180_000 });

  test.beforeAll(async () => {
    ids.push(await criarConta(conta, senha));
  });
  test.afterAll(async () => {
    await apagarContas(ids);
  });

  for (const w of [390, 1280] as const) {
    test(`a ${w} px: do menu à entrada, e da entrada ao passo 1 sem qualificação`, async ({ browser }) => {
      const p = await entrar(browser, conta.email, senha);
      await p.setViewportSize({ width: w, height: w === 390 ? 844 : 900 });

      // O item do menu ("Anuncie o seu imóvel" → /dashboard/anunciar) é o ANUNCIAR de config/menu-por-papel.ts, que o
      // menu lateral lê (o menu único do E1427 está noutro PR); a trava D14a (menu-destinos.test.ts) prende-o.
      await p.goto("/dashboard/anunciar", { waitUntil: "domcontentloaded" });
      const entrada = p.getByTestId("anunciar-entrada");
      await expect(entrada).toBeVisible({ timeout: 30_000 });
      await expect(entrada.getByRole("heading", { level: 1 })).toHaveText("Anunciar a sua casa");
      await expect(entrada).toContainText("Como é o cadastro");
      await expect(entrada).toContainText("Quanto custa");
      await expect(entrada).toContainText("Anunciar é grátis.");
      await expect(p.getByRole("main").getByRole("link", { name: "Voltar", exact: true })).toHaveCount(1);
      await expect(p.getByRole("main").locator('[data-cta="primary"]')).toHaveCount(1);
      await expect(p.getByTestId("anunciar-rascunho")).toHaveCount(0);
      await semEstouro(p);
      await capturar(p, "t14-entrada", w);

      await p.getByTestId("anunciar-comecar").click();
      await expect(p).toHaveURL(/\/dashboard\/imoveis\/novo\?etapa=tipo$/, { timeout: 40_000 });
      await expect(p.getByTestId("qualificacao")).toHaveCount(0);
      await p.waitForTimeout(1500);
      await expect(p.getByTestId("qualificacao")).toHaveCount(0);
      expect(new URL(p.url()).searchParams.get("novo")).toBeNull();
      await semEstouro(p);
      await capturar(p, "t14-passo1", w);
      await p.context().close();
    });
  }
});
