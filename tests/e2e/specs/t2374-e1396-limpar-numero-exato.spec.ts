import { test, expect, type Page } from "@playwright/test";
import { abrirSecao } from "../fixtures/busca-folha";

/*
  T2374 — E1396 (prova ao vivo do Gerente no E1390, 10/12): na folha própria "Quartos e banheiros", escolher 1 quarto,
  marcar "Número exato" e tocar em "Limpar" da secção Quartos limpava o rádio e devolvia o contador a "Mostrar 15 imóveis",
  mas a caixa "Número exato" FICAVA marcada — um estado órfão. O "Limpar" de cada secção limpa também a SUA caixa
  "Número exato", nas duas secções (Quartos e Banheiros), e na secção "Quartos e banheiros" da folha "Filtros".
  Também: com só a caixa marcada, o "Limpar" fica ligado (há o que limpar) e limpa-a.
  Visitante, 390 px.
*/

async function abrirFolhaQuartos(page: Page) {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/buscar", { waitUntil: "domcontentloaded" });
  await expect(page.getByTestId("cartao-imovel").first()).toBeVisible({ timeout: 20_000 });
  await page.getByTestId("pilula-quartos").click();
  await expect(page.getByTestId("folha-quartos")).toBeVisible();
  return Number(await page.getByTestId("aplicar-quartos").getAttribute("data-total"));
}

for (const g of [
  { nome: "Quartos", opcao: "faceta-quartos-1", exato: "faceta-exato", limpar: "limpar-quartos" },
  { nome: "Banheiros", opcao: "faceta-banheiros-1", exato: "faceta-exato-banheiros", limpar: "limpar-banheiros" },
] as const) {
  test(`folha própria — ${g.nome}: 1 + Número exato, Limpar → rádio, contador e a caixa voltam ao início`, async ({ page }) => {
    const total = await abrirFolhaQuartos(page);
    await page.getByTestId(g.opcao).click();
    await expect(page.getByTestId(g.opcao)).toHaveAttribute("aria-checked", "true");
    await page.getByTestId(g.exato).check();
    await expect(page.getByTestId(g.exato)).toBeChecked();

    await page.getByTestId(g.limpar).click();
    await expect(page.getByTestId(g.opcao)).toHaveAttribute("aria-checked", "false");
    await expect(page.getByTestId("aplicar-quartos")).toHaveAttribute("data-total", String(total));
    // O estado órfão do E1396: a caixa "Número exato" desta secção também sai.
    await expect(page.getByTestId(g.exato)).not.toBeChecked();
    // E nada mais escolhido: o "Limpar" volta a desligado.
    await expect(page.getByTestId(g.limpar)).toBeDisabled();
  });

  test(`folha própria — ${g.nome}: só a caixa Número exato marcada liga o Limpar, que a limpa`, async ({ page }) => {
    await abrirFolhaQuartos(page);
    await expect(page.getByTestId(g.limpar)).toBeDisabled();
    await page.getByTestId(g.exato).check();
    await expect(page.getByTestId(g.limpar)).toBeEnabled();
    await page.getByTestId(g.limpar).click();
    await expect(page.getByTestId(g.exato)).not.toBeChecked();
  });
}

test("folha própria — Limpar de Banheiros não mexe na caixa de Quartos", async ({ page }) => {
  // Pista 3 (ORDEM-DUET-2306): a outra direcção — sem ela, um Limpar de Banheiros que zerasse também o Número exato de
  // Quartos passava a t2374 inteira (mutante no laboratório, run 48658046116).
  await abrirFolhaQuartos(page);
  await page.getByTestId("faceta-quartos-1").click();
  await page.getByTestId("faceta-exato").check();
  await page.getByTestId("faceta-banheiros-1").click();
  await page.getByTestId("faceta-exato-banheiros").check();
  await page.getByTestId("limpar-banheiros").click();
  await expect(page.getByTestId("faceta-exato-banheiros")).not.toBeChecked();
  await expect(page.getByTestId("faceta-quartos-1")).toHaveAttribute("aria-checked", "true");
  await expect(page.getByTestId("faceta-exato")).toBeChecked();
});

test("folha própria — Limpar de uma secção não mexe na caixa da outra", async ({ page }) => {
  await abrirFolhaQuartos(page);
  await page.getByTestId("faceta-quartos-1").click();
  await page.getByTestId("faceta-exato").check();
  await page.getByTestId("faceta-banheiros-1").click();
  await page.getByTestId("faceta-exato-banheiros").check();
  await page.getByTestId("limpar-quartos").click();
  await expect(page.getByTestId("faceta-exato")).not.toBeChecked();
  await expect(page.getByTestId("faceta-banheiros-1")).toHaveAttribute("aria-checked", "true");
  await expect(page.getByTestId("faceta-exato-banheiros")).toBeChecked();
});

test("folha Filtros — secção Quartos e banheiros: 1 + Número exato, Limpar → a caixa também sai", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/buscar", { waitUntil: "domcontentloaded" });
  await expect(page.getByTestId("cartao-imovel").first()).toBeVisible({ timeout: 20_000 });
  await page.getByTestId("pilula-mais").click();
  await abrirSecao(page, "quartos");
  const total = Number(await page.getByTestId("aplicar-filtros").getAttribute("data-total"));
  await page.getByTestId("faceta-quartos-1").click();
  await page.getByTestId("faceta-exato").check();
  await page.getByTestId("limpar-quartos").click();
  await expect(page.getByTestId("faceta-quartos-1")).toHaveAttribute("aria-checked", "false");
  await expect(page.getByTestId("aplicar-filtros")).toHaveAttribute("data-total", String(total));
  await expect(page.getByTestId("faceta-exato")).not.toBeChecked();
});
