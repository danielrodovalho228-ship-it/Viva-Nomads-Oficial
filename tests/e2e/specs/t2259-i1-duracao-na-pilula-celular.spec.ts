import { test, expect, type Page } from "@playwright/test";

/*
  T2259 — I1, PR 4334: no CELULAR (390 px) a duração da estadia saiu da folha "Mais filtros"; tem de estar na pílula
  Datas e filtrar de verdade — a opção fica ativa, o endereço leva ?periodo=, a pílula diz a duração e a folha já não
  tem a Estadia. Fecho da Pista 3: a t2049 do PR prova só a 1280 px. Visitante, só leitura.
*/
async function abrirDatas(page: Page) {
  const painel = page.getByTestId("painel-pilula-datas");
  await expect(async () => {
    if (!(await painel.isVisible())) await page.getByTestId("pilula-datas").click({ timeout: 5_000 });
    await expect(painel).toBeVisible({ timeout: 2_000 });
  }).toPass({ timeout: 30_000 });
  return painel;
}

test("390 px: a duração escolhe-se na pílula Datas e filtra; a folha não tem a Estadia", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/buscar", { waitUntil: "domcontentloaded" });
  await expect(page.getByTestId("card-resultado").first()).toBeVisible({ timeout: 30_000 });
  const datas = await abrirDatas(page);
  await expect(datas.getByText("Por quanto tempo?")).toBeVisible();
  const habilitada = datas.locator('[data-testid^="pilula-datas-estadia-"]:not([disabled])').first();
  await expect(habilitada).toBeVisible();
  const id = (await habilitada.getAttribute("data-testid"))!;
  const v = id.split("-").pop();
  await habilitada.scrollIntoViewIfNeeded();
  await habilitada.click();
  await expect(page).toHaveURL(new RegExp(`[?&]periodo=${v}(&|$)`), { timeout: 15_000 });
  await expect(page.getByTestId("pilula-datas")).toHaveAttribute("data-valor", /meses$/, { timeout: 15_000 });
  await page.reload({ waitUntil: "domcontentloaded" });
  await expect(page.getByTestId("pilula-datas")).toHaveAttribute("data-valor", /meses$/, { timeout: 30_000 });
  await expect(page.locator('[data-testid^="faceta-estadia-"]')).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(1);
});
