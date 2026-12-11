import { test, expect, type Page } from "@playwright/test";
import { NO_LABORATORIO, adm, apagarContas, criarConta, entrarNaPagina, novaSenha, novoSufixo } from "../fixtures/laboratorio";

/*
  T2381 — E1393: os dois vazios do painel que ficaram sem desenho na fornada 6 do E1374. Só no laboratório.
  Morador novo, a 390 e 1280:
    • Solicitações vazia: o desenho "manutencao", um só, à vista, 128×96, antes da frase, sem o ícone de linha;
    • Buscas salvas: sem nenhuma busca guardada, o vazio da página tem o desenho "busca" (Pista 3, os dois ramos);
    • Buscas salvas: com UMA busca salva, apagá-la deixa o vazio com o desenho "busca" (antes a lista ficava em branco).
*/
const senha = novaSenha();
const sufixo = novoSufixo();
const morador = { email: `morador.e1393.${sufixo}@lab.vivanomads.test`, nome: "Rui Vazio", role: "tenant" as const };
let id: string | undefined;

async function desenhoDoVazio(page: Page, nome: string, frase: RegExp) {
  const desenho = page.locator(`main svg[data-ilustracao="${nome}"]`);
  await expect(desenho, `o desenho "${nome}"`).toHaveCount(1, { timeout: 20_000 });
  await expect(desenho).toBeVisible();
  expect(await page.locator("main svg[data-ilustracao]").count(), "um desenho só").toBe(1);
  const c = (await desenho.boundingBox())!;
  expect([Math.round(c.width), Math.round(c.height)]).toEqual([128, 96]);
  const texto = (await page.getByRole("main").getByText(frase).first().boundingBox())!;
  expect(c.y + c.height, "o desenho antes da frase").toBeLessThanOrEqual(texto.y);
  await expect(page.getByTestId("estado-vazio-icone"), "sem o ícone de linha").toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(1);
}

test.describe("T2381 — E1393: Buscas salvas e Solicitações vazias com o desenho da família", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório.");

  test.beforeAll(async () => {
    id = await criarConta(morador, senha);
  });
  test.afterAll(async () => {
    await apagarContas([id]);
  });

  for (const largura of [390, 1280] as const) {
    test(`${largura} px — Solicitações vazia`, async ({ page }) => {
      await page.setViewportSize({ width: largura, height: 900 });
      await entrarNaPagina(page, morador.email, senha);
      await page.goto("/dashboard/solicitacoes", { waitUntil: "networkidle" });
      await desenhoDoVazio(page, "manutencao", /Você ainda não abriu nenhuma solicitação/);
      await page.screenshot({ path: `tests/laboratorio/saida/t2381-solicitacoes-${largura}.png` });
    });

    // Pista 3 (mordida da ORDEM-2322): o OUTRO ramo do vazio das buscas salvas — a conta que nunca guardou nenhuma
    // (o vazio vem da página, no servidor). O Gerente registou "só ícone de linha" num dos dois ramos; os dois ficam presos.
    test(`${largura} px — Buscas salvas sem nenhuma busca guardada`, async ({ page }) => {
      await page.setViewportSize({ width: largura, height: 900 });
      await entrarNaPagina(page, morador.email, senha);
      await adm().from("buscas_salvas").delete().eq("usuario_id", id!);
      await page.goto("/dashboard/buscas", { waitUntil: "networkidle" });
      await expect(page.getByTestId("busca-salva-item")).toHaveCount(0);
      await desenhoDoVazio(page, "busca", /Nenhuma busca salva ainda/);
      await page.screenshot({ path: `tests/laboratorio/saida/t2381-buscas-nenhuma-${largura}.png` });
    });

    test(`${largura} px — Buscas salvas depois de apagar a última`, async ({ page }) => {
      await page.setViewportSize({ width: largura, height: 900 });
      await entrarNaPagina(page, morador.email, senha);
      const resumo = `Uberlândia t2381 ${largura}`;
      const { error } = await adm().from("buscas_salvas").insert({ usuario_id: id, parametros: `cidade=Uberl%C3%A2ndia&t=${largura}`, resumo });
      expect(error).toBeNull();
      await page.goto("/dashboard/buscas", { waitUntil: "networkidle" });
      await expect(page.getByTestId("busca-salva-item")).toHaveCount(1, { timeout: 20_000 });
      await page.getByRole("button", { name: `Apagar a busca ${resumo}` }).click();
      await expect(page.getByTestId("busca-salva-item")).toHaveCount(0);
      await desenhoDoVazio(page, "busca", /Nenhuma busca salva ainda/);
      await page.screenshot({ path: `tests/laboratorio/saida/t2381-buscas-apagada-${largura}.png` });
    });
  }
});
