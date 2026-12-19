import { test, expect, type Page } from "@playwright/test";
import { authFile } from "../fixtures/auth";
import { barraDoPapel, faixa, reporModoProprietario, trocarPapelPeloMenu } from "../fixtures/menu-unico";

/*
  t9626 — §67, nota (2) (decisão do coordenador; frente de desempenho, depois do fecho do menu): enquanto a ligação para
  o outro modo está por confirmar (§44 regra 2), o SincronizarPapel não vai ao servidor. Antes, ele via a área ≠ o modo
  escolhido e chamava usarPapel(alvo, "area") uma vez por aba — uma ida e volta que, numa conta com imóvel, não grava nada
  (só o 1º acesso grava, E283) e acaba num EVENTO_PAPEL sem mudança.
  Medido por tela (§28), com a conta de teste do proprietário (os dois papéis), contando as ações do servidor (POST com o
  cabeçalho Next-Action) da carga até à tela de confirmação parada:
  - Morador numa ligação do dono (/dashboard/leads, 390 px);
  - Proprietário numa ligação do morador (/dashboard/favoritos, 1280 px).
  As contagens saem no relatório (anotação "idas"): o antes (main) e o depois (esta cura), no comentário do PR.
  O modo da conta é reposto no fim (afterEach), mesmo se o teste falhar.
*/

type Ida = { area: boolean };

/** Regista as ações do servidor (POST com Next-Action) da página; `area` = a chamada usarPapel(…, "area"). */
function contarIdas(p: Page): Ida[] {
  const idas: Ida[] = [];
  p.on("request", (r) => {
    if (r.method() !== "POST" || !r.headers()["next-action"]) return;
    idas.push({ area: /"area"\s*\]/.test(r.postData() ?? "") });
  });
  return idas;
}

const TELAS = [
  { nome: "Morador numa ligação do dono", modo: "morador" as const, rota: "/dashboard/leads", alvo: "owner", barra: "morador", largura: 390 },
  { nome: "Proprietário numa ligação do morador", modo: "proprietario" as const, rota: "/dashboard/favoritos", alvo: "tenant", barra: "proprietario", largura: 1280 },
];

test.describe("t9626 — §67 nota 2: sem ida ao servidor enquanto a ligação está por confirmar @E44", () => {
  test.use({ storageState: authFile("proprietario") });
  test.afterEach(async ({ page }) => {
    await reporModoProprietario(page);
  });

  for (const t of TELAS) {
    test(`${t.nome} (${t.rota}, ${t.largura} px): nenhuma chamada usarPapel(…, "area")`, async ({ page }) => {
      await page.setViewportSize({ width: t.largura, height: 900 });
      await page.goto("/dashboard", { waitUntil: "domcontentloaded" });
      await expect(faixa(page)).toBeVisible({ timeout: 30_000 });
      await trocarPapelPeloMenu(page, t.modo);
      await expect(barraDoPapel(page)).toHaveAttribute("data-papel", t.barra, { timeout: 30_000 });

      // A medição começa na carga da ligação e acaba com a tela de confirmação parada (3 s sem mudança de modo).
      const idas = contarIdas(page);
      await page.goto(t.rota, { waitUntil: "domcontentloaded" });
      const tela = page.getByTestId("confirmar-ligacao");
      await expect(tela).toBeVisible({ timeout: 30_000 });
      await expect(tela).toHaveAttribute("data-alvo", t.alvo);
      await page.waitForLoadState("networkidle").catch(() => {});
      await page.waitForTimeout(3_000);
      await expect(barraDoPapel(page)).toHaveAttribute("data-papel", t.barra);

      const porArea = idas.filter((i) => i.area).length;
      const medida = `${t.rota}: ${idas.length} ações do servidor, ${porArea} usarPapel(…, "area")`;
      test.info().annotations.push({ type: "idas", description: medida });
      console.log(`[t9626] ${medida}`);
      expect(porArea, `usarPapel(…, "area") com a ligação por confirmar em ${t.rota}`).toBe(0);
    });
  }
});
