import { test, expect } from "@playwright/test";
import { authFile } from "../fixtures/auth";
import { hasAccount } from "../fixtures/accounts";
import { comServicos } from "../fixtures/servicos-publicos";
import { faixa } from "../fixtures/menu-unico";

/*
  T902 — E467 (PC11): o rodapé das páginas públicas oferece "Entrar ou cadastrar" só para quem NÃO está logado — com a
  sessão (cabeçalho "Meu painel"), o link some; "Meu painel" segue no rodapé. Página pública do parceiro e a home.
  390 e 1280.
*/
const ROTAS = [...comServicos("/parceiros"), "/"];

for (const w of [1280, 390] as const) {
  test.describe(`T902 — E467 a ${w} px`, () => {
    test.use({ viewport: { width: w, height: w === 390 ? 844 : 900 } });

    test.describe("visitante", () => {
      test.use({ storageState: { cookies: [], origins: [] } });
      test("o rodapé oferece entrar ou cadastrar", async ({ page }) => {
        for (const rota of ROTAS) {
          await page.goto(rota, { waitUntil: "domcontentloaded" });
          await expect(page.locator("footer").getByTestId("rodape-entrar"), rota).toHaveText("Entrar ou cadastrar", { timeout: 20_000 });
        }
      });
    });

    test.describe("logado", () => {
      test.skip(!hasAccount("inquilino"), "conta de teste do morador não configurada");
      test.use({ storageState: authFile("inquilino") });
      test("o rodapé não oferece entrar; 'Meu painel' fica", async ({ page }) => {
        for (const rota of ROTAS) {
          await page.goto(rota, { waitUntil: "domcontentloaded" });
          // Asserção alterada (E1427, menu único, Daniel 11/12; components/menu-unico/cabecalho-publico.tsx): com sessão, o
          // cabeçalho das páginas públicas é a faixa do menu único (a do painel), sem o "Meu painel" da Navbar antiga, em
          // todas as larguras. O sinal do cabeçalho logado passa a ser a faixa com o ≡, agora também a 390 (antes só a 1280).
          await expect(faixa(page), `${rota}: cabeçalho logado`).toBeVisible({ timeout: 20_000 });
          await expect(faixa(page).getByTestId("mu-abrir-menu"), `${rota}: o ≡ da faixa`).toBeVisible();
          await expect(page.getByRole("link", { name: "Entrar", exact: true }), `${rota}: sem Entrar no cabeçalho`).toHaveCount(0);
          const rodape = page.locator("footer");
          // O servidor desenha o estado deslogado; com a sessão lida no navegador, o link sai.
          await expect(rodape.getByTestId("rodape-entrar"), rota).toHaveCount(0, { timeout: 20_000 });
          await expect(rodape.getByText("Entrar ou cadastrar"), rota).toHaveCount(0);
          await expect(rodape.getByRole("link", { name: "Meu painel" }), rota).toHaveAttribute("href", "/dashboard");
        }
      });
    });
  });
}
