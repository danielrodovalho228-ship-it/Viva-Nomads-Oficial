import { test, expect, type Locator, type Page } from "@playwright/test";
import { NO_LABORATORIO, apagarContas, adm, criarConta, criarImovelPronto, novaSenha, novoSufixo } from "../fixtures/laboratorio";

/*
  T2368 — E1384: na /buscar, a opção em cinza (desativada porque daria 0 imóveis com os filtros escolhidos) vem com a
  explicação VISÍVEL logo abaixo do seu grupo e citada por aria-describedby. Só no laboratório (precisa de imóvel).
  Fixture própria: um Studio de 1 quarto numa cidade só do teste — então, na pílula Tipo, todos os outros tipos ficam
  em cinza, e na folha "Mais filtros" os Quartos 2+ e 3+ também.
  Regra conferida em cada grupo aberto, a 390 e 1280:
    • toda opção desativada cita (aria-describedby) um elemento VISÍVEL com o texto da combinação;
    • toda linha de explicação visível é citada por alguma opção desativada (sem explicação solta);
    • a opção que tem imóvel continua ativa e não cita nada.
  A prova dos dois estados (grupo com e sem cinza) numa base variada fica para a semente da ORDEM-DUET-2257 (ver o PR).
*/
const TEXTO = "Opções em cinza: nenhum imóvel com isso nos filtros que você escolheu.";
const senha = novaSenha();
const sufixo = novoSufixo();
const CIDADE = `Cidade Cinza ${sufixo}`;
const dono = { email: `dono.t2368.${sufixo}@lab.vivanomads.test`, nome: "Celeste Cinza", role: "owner" as const };
const ids: { dono?: string; imovel?: string } = {};

async function confereCinza(page: Page, escopo: Locator) {
  const desativadas = escopo.locator("button[disabled][data-n]");
  const total = await desativadas.count();
  expect(total, "o grupo tem opção em cinza").toBeGreaterThan(0);
  const citadas = new Set<string>();
  for (let i = 0; i < total; i++) {
    const id = await desativadas.nth(i).getAttribute("aria-describedby");
    expect(id, `${await desativadas.nth(i).getAttribute("data-testid")} cita a explicação`).toBeTruthy();
    citadas.add(id!);
    const linha = page.locator(`[id="${id}"]`);
    await expect(linha).toBeVisible();
    await expect(linha).toHaveText(TEXTO);
  }
  const linhas = escopo.getByTestId("opcoes-cinza-explicacao");
  for (let i = 0; i < (await linhas.count()); i++) expect(citadas.has((await linhas.nth(i).getAttribute("id"))!), "explicação sem opção em cinza").toBe(true);
}

test.describe("T2368 — E1384: opções em cinza explicadas na /buscar", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório.");
  test.describe.configure({ mode: "serial", timeout: 120_000 });
  test.use({ storageState: { cookies: [], origins: [] } });

  test.beforeAll(async () => {
    ids.dono = await criarConta(dono, senha);
    ids.imovel = await criarImovelPronto(ids.dono, `Studio Cinza ${sufixo}`, { ativo: true, preco: 2000 });
    const { error } = await adm().from("properties").update({ city: CIDADE, property_type: "Studio", bedrooms: 1 }).eq("id", ids.imovel);
    if (error) throw error;
  });
  test.afterAll(async () => {
    await apagarContas([ids.dono]);
  });

  for (const largura of [390, 1280] as const) {
    test(`${largura} px — Tipo e Quartos: a opção em cinza tem a linha visível que a explica`, async ({ page }) => {
      await page.setViewportSize({ width: largura, height: 900 });
      await expect(async () => {
        await page.goto(`/buscar?local=${encodeURIComponent(CIDADE)}`, { waitUntil: "domcontentloaded" });
        await page.getByTestId("pilula-tipo").click({ timeout: 5_000 });
        await expect(page.getByTestId("grupo-opcoes-tipo")).toBeVisible({ timeout: 5_000 });
      }).toPass({ timeout: 60_000 });
      const tipo = page.getByTestId("grupo-opcoes-tipo");
      await expect(page.getByTestId("pilula-tipo-studio")).toBeEnabled();
      expect(await page.getByTestId("pilula-tipo-studio").getAttribute("aria-describedby")).toBeNull();
      await expect(page.getByTestId("pilula-tipo-casa")).toBeDisabled();
      await confereCinza(page, tipo);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(1);
      await page.screenshot({ path: `tests/laboratorio/saida/t2368-tipo-${largura}.png` });

      await page.keyboard.press("Escape");
      await page.getByTestId("pilula-mais").click();
      const folha = page.getByTestId("painel-filtros");
      await expect(folha).toBeVisible();
      await expect(page.getByTestId("faceta-quartos-1")).toBeEnabled();
      await expect(page.getByTestId("faceta-quartos-2")).toBeDisabled();
      await expect(page.getByTestId("faceta-quartos-3")).toBeDisabled();
      const quartos = folha.locator("fieldset", { has: page.getByTestId("faceta-quartos-2") });
      await confereCinza(page, quartos);
      await confereCinza(page, folha);
      await page.screenshot({ path: `tests/laboratorio/saida/t2368-folha-${largura}.png` });
    });
  }
});
