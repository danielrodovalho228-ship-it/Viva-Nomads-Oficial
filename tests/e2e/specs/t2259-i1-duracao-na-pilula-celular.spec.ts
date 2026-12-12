import { test, expect, type Page } from "@playwright/test";

/*
  T2259 — I1, PR 4334: no CELULAR (390 px) a duração da estadia saiu da folha "Mais filtros"; tem de estar na pílula
  Datas e filtrar de verdade — a opção fica ativa, o endereço leva ?periodo=, a pílula diz a duração e a folha já não
  tem a Estadia. Fecho da Pista 3: a t2049 do PR prova só a 1280 px. Visitante, só leitura.
*/
async function abrirDatas(page: Page) {
  const painel = page.getByTestId("painel-pilula-datas");
  await expect(async () => {
    // Asserção alterada (E1390, 10/12): a pílula Datas saiu; a linha de resumo da barra (barra-abrir) abre o painel de
    // local e datas, com a seção painel-pilula-datas (os mesmos chips de estadia).
    if (!(await painel.isVisible())) await page.getByTestId("barra-abrir").click({ timeout: 5_000 });
    await expect(painel).toBeVisible({ timeout: 2_000 });
  }).toPass({ timeout: 30_000 });
  return painel;
}

test("390 px: a duração escolhe-se na pílula Datas e filtra; a folha não tem a Estadia", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/buscar", { waitUntil: "domcontentloaded" });
  await expect(page.getByTestId("card-resultado").first()).toBeVisible({ timeout: 30_000 });
  const datas = await abrirDatas(page);
  // ASSERÇÃO ALTERADA (E1415 / M10, ORDEM-DUET-2376): o rótulo novo do grupo da duração.
  await expect(datas.getByText("Quanto tempo você quer ficar?")).toBeVisible();
  const habilitada = datas.locator('[data-testid^="pilula-datas-estadia-"]:not([disabled])').first();
  await expect(habilitada).toBeVisible();
  const id = (await habilitada.getAttribute("data-testid"))!;
  const v = id.split("-").pop();
  await habilitada.scrollIntoViewIfNeeded();
  await habilitada.click();
  // Asserção alterada (E1397, 11/12): a folha "Buscar" edita um rascunho; a duração vale no botão "Buscar" (à FF).
  await page.getByTestId("folha-busca-buscar").click();
  await expect(page).toHaveURL(new RegExp(`[?&]periodo=${v}(&|$)`), { timeout: 15_000 });
  // Asserção alterada (E1390, 10/12): a duração aparece na linha de resumo da barra ("1–2 meses • …"), não mais na pílula.
  await expect(page.getByTestId("barra-resumo")).toHaveText(/meses · /, { timeout: 15_000 }); // Asserção alterada (E1397, 11/12): o resumo da barra separa as partes com "·", como no app real.
  await page.reload({ waitUntil: "domcontentloaded" });
  // Asserção alterada (E1390, 10/12): idem, depois de recarregar — a linha de resumo segue com a duração.
  await expect(page.getByTestId("barra-resumo")).toHaveText(/meses · /, { timeout: 30_000 }); // Asserção alterada (E1397, 11/12): o resumo da barra separa as partes com "·", como no app real.
  await expect(page.locator('[data-testid^="faceta-estadia-"]')).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(1);
});
