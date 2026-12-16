import { test, expect, type Page } from "@playwright/test";
import { authFile } from "../fixtures/auth";

/*
  T2497 — E1495 (Gerente, ronda das 18h de 14/12: resíduo do E1487 provado ao vivo) — menu único SEM troca de modo.
  1. O Início (/dashboard) não tem o grupo «Modo» com os botões Morador e Proprietário (o interruptor do E1467 saiu).
  2. As abas de trabalho são as da CONTA (abas-painel.ts, papelDasAbasDaConta): o mesmo conjunto, em nome e ordem, no
     Início, em Meus pedidos (/dashboard/pedidos — onde o dono via as abas do morador), nos Anúncios e na /buscar; na faixa
     do computador (1280) e na barra de baixo do celular (390).
  A trava do modelo (sem modo, sem área de página) está no teste unitário e1495-sem-troca-de-modo.test.ts.
*/

const semNumeros = (s: string) => s.replace(/\d+/g, "").replace(/\s+/g, " ").trim();
const TELAS = ["/dashboard", "/dashboard/pedidos", "/dashboard/imoveis", "/buscar"];

async function abasDaFaixa(p: Page): Promise<string[]> {
  const abas = p.getByTestId("mu-faixa").getByTestId("mu-faixa-aba");
  await expect(abas.first()).toBeVisible({ timeout: 30_000 });
  return (await abas.allInnerTexts()).map(semNumeros);
}

async function abasDaBarra(p: Page): Promise<string[]> {
  const abas = p.locator('[data-testid="mu-barra"]:visible [data-testid="mu-aba"]');
  await expect(abas.first()).toBeVisible({ timeout: 30_000 });
  // Na /buscar (página pública) a barra nasce na versão de visitante ("Entrar") até a sessão chegar.
  await expect.poll(async () => (await abas.allInnerTexts()).map(semNumeros).includes("Entrar"), { timeout: 30_000 }).toBe(false);
  return (await abas.allInnerTexts()).map(semNumeros);
}

/** Lê as abas depois de os números da conta chegarem (o conjunto assenta e não muda mais). */
async function abasAssentes(p: Page, ler: (p: Page) => Promise<string[]>): Promise<string[]> {
  await p.waitForLoadState("networkidle", { timeout: 15_000 }).catch(() => {});
  return ler(p);
}

for (const papel of ["inquilino", "proprietario"] as const) {
  test.describe(`T2497 — E1495 sem troca de modo (${papel})`, () => {
    test.use({ storageState: authFile(papel) });

    test("o Início não tem o grupo «Modo» com Morador e Proprietário", async ({ page }) => {
      for (const largura of [1280, 390]) {
        await page.setViewportSize({ width: largura, height: largura === 390 ? 844 : 900 });
        await page.goto("/dashboard", { waitUntil: "domcontentloaded" });
        await expect(page.getByTestId("inicio-topo")).toBeVisible({ timeout: 30_000 });
        await expect(page.getByRole("group", { name: "Modo" }), `@${largura}`).toHaveCount(0);
        await expect(page.locator('[data-testid^="inicio-modo"]'), `@${largura}`).toHaveCount(0);
        await expect(page.getByRole("button", { name: /^(Morador|Proprietário)$/ }), `@${largura}`).toHaveCount(0);
      }
    });

    for (const largura of [1280, 390] as const) {
      test(`${largura} px — as abas são as mesmas em todas as páginas (as da conta)`, async ({ page }) => {
        await page.setViewportSize({ width: largura, height: largura === 390 ? 844 : 900 });
        const ler = largura === 1280 ? abasDaFaixa : abasDaBarra;
        const vistas: Record<string, string[]> = {};
        for (const tela of TELAS) {
          await page.goto(tela, { waitUntil: "domcontentloaded" });
          vistas[tela] = await abasAssentes(page, ler);
        }
        console.log(`t2497|${papel}|${largura}|${JSON.stringify(vistas)}`);
        for (const tela of TELAS) expect(vistas[tela], `${tela}: o mesmo conjunto do Início`).toEqual(vistas["/dashboard"]);
        expect(vistas["/dashboard"]).toHaveLength(5);
      });
    }
  });
}
