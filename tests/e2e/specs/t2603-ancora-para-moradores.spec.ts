import { test, expect, type Page } from "@playwright/test";
import { NO_LABORATORIO, adm, apagarContas, criarConta, entrar, novaSenha, novoSufixo } from "../fixtures/laboratorio";

/*
  T2603 — Nota C do §60 (coordenador, 18/12): /como-funciona#para-moradores é a âncora da seção dos moradores, e a antiga
  /como-funciona#para-inquilinos (links já enviados) continua a funcionar e chega ao MESMO sítio: a mesma altura de
  rolagem, com o título da seção à vista. Página pública, sem sessão. Nasce vermelho na main: #para-moradores não existe
  (a página fica no topo). Capturas da janela a 390 e 1280 em tests/laboratorio/saida.
  Depois de o #4894 fundir (19/12): o "Como funciona a conversa" das Mensagens vazias do morador leva à âncora nova e
  chega à seção dos moradores (só no laboratório: conta de morador criada e apagada aqui).
*/
const SAIDA = "tests/laboratorio/saida";
const TITULO = "Para quem busca um imóvel";

async function pararEm(page: Page, ancora: string): Promise<number> {
  await page.goto(`/como-funciona#${ancora}`, { waitUntil: "load" });
  // A rolagem é suave (scroll-smooth no <html>): espera a altura parar de mudar.
  let antes = -1;
  let agora = await page.evaluate(() => window.scrollY);
  for (let i = 0; i < 40 && agora !== antes; i++) {
    await page.waitForTimeout(150);
    antes = agora;
    agora = await page.evaluate(() => window.scrollY);
  }
  return agora;
}

for (const w of [390, 1280] as const) {
  test(`${w} px — #para-moradores e a antiga #para-inquilinos chegam ao mesmo sítio da seção dos moradores`, async ({ browser }) => {
    const ctx = await browser.newContext({ viewport: { width: w, height: w === 390 ? 844 : 900 }, deviceScaleFactor: 2 });
    const page = await ctx.newPage();

    const yNova = await pararEm(page, "para-moradores");
    const secao = page.locator("section#para-moradores");
    await expect(secao).toHaveCount(1);
    await expect(secao.getByRole("heading", { name: TITULO })).toBeInViewport();
    expect(yNova, "a âncora nova não rolou até à seção").toBeGreaterThan(100);
    await page.screenshot({ path: `${SAIDA}/t2603-para-moradores-${w}.png` });

    const yAntiga = await pararEm(page, "para-inquilinos");
    // A marca antiga mora dentro da mesma seção (não é outra seção).
    expect(await page.evaluate(() => document.getElementById("para-inquilinos")?.closest("section")?.id ?? null)).toBe("para-moradores");
    await expect(secao.getByRole("heading", { name: TITULO })).toBeInViewport();
    await page.screenshot({ path: `${SAIDA}/t2603-para-inquilinos-${w}.png` });

    // O mesmo sítio: a mesma altura de rolagem (1 px de tolerância para arredondamento).
    expect(Math.abs(yAntiga - yNova), `nova=${yNova} antiga=${yAntiga}`).toBeLessThanOrEqual(1);
    await ctx.close();
  });
}

// A6 (mordida da Pista 3 no #4895, 19/12): a entrada «Para quem busca» da sub-navegação leva à seção dos moradores.
for (const w of [390, 1280] as const) {
  test(`${w} px — a sub-navegação «Para quem busca» aponta para #para-moradores e chega à seção`, async ({ browser }) => {
    const ctx = await browser.newContext({ viewport: { width: w, height: w === 390 ? 844 : 900 } });
    const page = await ctx.newPage();
    await page.goto("/como-funciona", { waitUntil: "load" });
    const entrada = page.getByRole("navigation", { name: "Seções desta página" }).getByRole("link", { name: "Para quem busca", exact: true });
    await expect(entrada).toHaveAttribute("href", "#para-moradores");
    await entrada.click();
    await expect(page).toHaveURL(/\/como-funciona#para-moradores$/);
    await expect(page.locator("section#para-moradores").getByRole("heading", { name: TITULO })).toBeInViewport();
    await ctx.close();
  });
}

test.describe("T2603 — Mensagens vazias do morador: o link leva à âncora nova", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório.");
  const senha = novaSenha();
  const conta = { email: `morador.t2603.${novoSufixo()}@lab.vivanomads.test`, nome: "Lia Moradora", role: "tenant" as const };
  let id = "";
  test.beforeAll(async () => {
    id = await criarConta(conta, senha);
    await adm().from("profiles").update({ preferred_mode: "tenant", papel_ativo: "morador", papel_ativo_escolhido_em: new Date().toISOString() }).eq("id", id);
  });
  test.afterAll(async () => {
    await apagarContas([id]);
  });

  test("o 'Como funciona a conversa' aponta para #para-moradores e chega à seção dos moradores", async ({ browser }) => {
    const page = await entrar(browser, conta.email, senha);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/dashboard/mensagens", { waitUntil: "domcontentloaded" });
    const link = page.getByRole("link", { name: "Como funciona a conversa" });
    await expect(link).toHaveAttribute("href", "/como-funciona#para-moradores");
    await link.click();
    await expect(page).toHaveURL(/\/como-funciona#para-moradores$/);
    await expect(page.locator("section#para-moradores").getByRole("heading", { name: TITULO })).toBeInViewport({ timeout: 10_000 });
    await page.context().close();
  });
});
