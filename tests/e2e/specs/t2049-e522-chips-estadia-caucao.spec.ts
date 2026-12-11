import { test, expect, type Page } from "@playwright/test";
import { opcaoDaFolha } from "../fixtures/busca-folha";

/*
  T2049 — E522 (Pista 3, cobertura do mapa das 142; autorizado pelo Gerente em 15/11) @E522 @ao-vivo-seguro
  Regra: os chips de Estadia (1–2 / 3–4 / 5–6 meses, na pílula Datas desde o I1) e de Contrato › Caução ("Mais filtros") FILTRAM de verdade: o chip
  tocado fica ativo, o "Mostrar N" passa a ser o número do próprio chip (a mesma regra da lista), e ao aplicar o filtro
  vai para o endereço e a lista mostra exatamente N anúncios (também depois de recarregar).
  Visitante, só leitura. Vale para qualquer catálogo: no de exemplo todas as faixas dão o mesmo número (é o que o E522
  explicou), mas o chip ativo, o endereço e a lista = contagem continuam valendo.
*/
test.use({ storageState: { cookies: [], origins: [] } });

async function abrirFolha(page: Page) {
  const folha = page.getByTestId("painel-filtros");
  // O botão existe antes da hidratação: repete o toque até a folha abrir (sem isso, o 1º clique pode se perder).
  await expect(async () => {
    if (!(await folha.isVisible())) await page.getByTestId("pilula-mais").click({ timeout: 5_000 });
    await expect(folha).toBeVisible({ timeout: 2_000 });
  }).toPass({ timeout: 30_000 });
  return folha;
}

// I1 (opção (a) do coordenador): a Estadia saiu da folha "Mais filtros" e mora só na pílula Datas — testada abaixo, com o
// mesmo ?periodo= de sempre. Aqui fica o chip de Contrato › Caução.
for (const chip of [{ testid: "faceta-garantia-caucao", param: "garantia=caucao" }]) {
  test(`T2049 — E522: o chip ${chip.testid} filtra (ativo, Mostrar N = chip, endereço e lista) @E522 @ao-vivo-seguro`, async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto("/buscar", { waitUntil: "domcontentloaded" });
    await expect(page.getByTestId("card-resultado").first()).toBeVisible({ timeout: 30_000 });
    const folha = await abrirFolha(page);
    // Asserção alterada (E1390, 10/12): o Contrato › Caução mora na seção "Só na Viva", fechada ao abrir — abre-se antes.
    const alvo = await opcaoDaFolha(page, chip.testid);
    await expect(alvo).toBeVisible();
    const n = Number(await alvo.getAttribute("data-n"));
    expect(Number.isInteger(n)).toBe(true);
    test.skip(n === 0 || (await alvo.isDisabled()), "Neste catálogo nenhum anúncio cabe neste chip (desabilitado): nada a filtrar.");
    await expect(alvo).toHaveAttribute("aria-pressed", "false");
    await alvo.click();
    await expect(alvo).toHaveAttribute("aria-pressed", "true");
    await expect(folha.getByTestId("aplicar-filtros")).toHaveAttribute("data-total", String(n));
    await folha.getByTestId("aplicar-filtros").click();
    await expect(page.getByTestId("painel-filtros")).toHaveCount(0);
    await expect(page).toHaveURL(new RegExp(`[?&]${chip.param}(&|$)`));
    await expect(page.getByTestId("card-resultado")).toHaveCount(n, { timeout: 15_000 });
    await expect(page.getByTestId("titulo-busca")).toContainText(String(n));
    // Recarregando o endereço, o filtro continua valendo.
    await page.reload({ waitUntil: "domcontentloaded" });
    await expect(page.getByTestId("card-resultado")).toHaveCount(n, { timeout: 30_000 });
  });
}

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

for (const v of [60, 120, 180]) {
  test(`T2049 — E522 + I1: a estadia ${v} na pílula Datas filtra (ativo, endereço ?periodo=${v} e lista) @E522 @ao-vivo-seguro`, async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto("/buscar", { waitUntil: "domcontentloaded" });
    await expect(page.getByTestId("card-resultado").first()).toBeVisible({ timeout: 30_000 });
    const datas = await abrirDatas(page);
    const alvo = datas.getByTestId(`pilula-datas-estadia-${v}`);
    await expect(alvo).toBeVisible();
    const n = Number(await alvo.getAttribute("data-n"));
    expect(Number.isInteger(n)).toBe(true);
    test.skip(n === 0 || (await alvo.isDisabled()), "Neste catálogo nenhum anúncio cabe nesta estadia (desabilitado): nada a filtrar.");
    await expect(alvo).toHaveAttribute("aria-pressed", "false");
    await alvo.click();
    await expect(alvo).toHaveAttribute("aria-pressed", "true");
    // Asserção alterada (E1397, 11/12): a folha "Buscar" edita um rascunho; a duração vale no botão "Buscar" (à FF).
    await page.getByTestId("folha-busca-buscar").click();
    await expect(page).toHaveURL(new RegExp(`[?&]periodo=${v}(&|$)`));
    await expect(page.getByTestId("card-resultado")).toHaveCount(n, { timeout: 15_000 });
    await expect(page.getByTestId("titulo-busca")).toContainText(String(n));
    // Recarregando o endereço, o filtro continua valendo e a pílula diz a duração.
    await page.reload({ waitUntil: "domcontentloaded" });
    await expect(page.getByTestId("card-resultado")).toHaveCount(n, { timeout: 30_000 });
    // Asserção alterada (E1390, 10/12): a duração aparece na linha de resumo da barra ("1–2 meses • …"), não mais na pílula.
    // Asserção alterada (E1397, 11/12): o resumo da barra separa as partes com "·", como no app real.
    await expect(page.getByTestId("barra-resumo")).toHaveText(/meses · /);
  });
}
