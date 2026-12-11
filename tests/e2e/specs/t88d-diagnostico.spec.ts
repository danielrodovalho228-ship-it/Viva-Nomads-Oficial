import { test, expect, type Page } from "@playwright/test";
import { NO_LABORATORIO, adm, apagarContas, criarConta, criarImovelPronto, novaSenha, novoSufixo } from "../fixtures/laboratorio";

/* Pista 3, ORDEM-DUET-2350 (2): diagnóstico do t88 — ensaio, não vai para o PR. */
const senha = novaSenha();
const dono = { email: `dono.t88d.${novoSufixo()}@lab.vivanomads.test`, nome: "Clara Diagnostico", role: "owner" as const };
const ids: { dono?: string; imovel?: string } = {};
const hoje = () => new Date(Date.now() - 3 * 3_600_000).toISOString().slice(0, 10);

async function estado(page: Page) {
  return page.evaluate(() => {
    const ativa = document.querySelector('[data-testid="nav-secoes"] a[aria-current="true"]')?.getAttribute("data-secao") ?? "-";
    const tops = ["visao-geral", "comodidades", "disponibilidade", "avaliacoes", "proprietario", "localizacao"].map(
      (id) => `${id}:${Math.round(document.getElementById(id)?.getBoundingClientRect().top ?? NaN)}`,
    );
    const loc = document.getElementById("localizacao")!.getBoundingClientRect();
    return { y: Math.round(window.scrollY), h: document.documentElement.scrollHeight, ih: window.innerHeight, ativa, locH: Math.round(loc.height), tops: tops.join(",") };
  });
}
async function amostrar(page: Page, rotulo: string, ms: number) {
  const t0 = Date.now();
  while (Date.now() - t0 < ms) {
    console.log(`T88D|${rotulo}|t=${Date.now() - t0}|${JSON.stringify(await estado(page))}`);
    await page.waitForTimeout(150);
  }
}
async function rodaAte(page: Page, rotulo: string) {
  for (let i = 0; i < 80; i++) {
    const top = await page.locator("#localizacao").evaluate((e) => e.getBoundingClientRect().top);
    if (top <= 140) break;
    await page.mouse.wheel(0, Math.min(200, Math.max(40, top - 120)));
    await page.waitForTimeout(60);
  }
  console.log(`T88D|${rotulo}|fim-da-roda|${JSON.stringify(await estado(page))}`);
}
async function abrir(page: Page) {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`/imoveis/${ids.imovel}`, { waitUntil: "networkidle" });
  await expect(page.getByTestId("nav-secoes")).toBeVisible();
  await page.mouse.move(700, 450);
}
const final = async (page: Page, rotulo: string) => {
  await page.waitForTimeout(2500);
  const e = await estado(page);
  console.log(`T88D|${rotulo}|FINAL|${JSON.stringify(e)}`);
  return e.ativa;
};

test.describe("T88D — diagnóstico da aba Localização", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório.");
  test.beforeAll(async () => {
    ids.dono = await criarConta(dono, senha);
    ids.imovel = await criarImovelPronto(ids.dono, "Apartamento diagnostico t88", { ativo: true, preco: 3100 });
    await adm().from("properties").update({ available_from: hoje() }).eq("id", ids.imovel);
  });
  test.afterAll(async () => apagarContas([ids.dono]));

  test("A — o passo do t88: clique em Avaliações e scrollIntoView da Localização logo a seguir", async ({ page }) => {
    await abrir(page);
    const nav = page.getByTestId("nav-secoes");
    await nav.getByRole("link", { name: /^Avaliações/ }).click();
    await expect(nav.getByRole("link", { name: /^Avaliações/ })).toHaveAttribute("aria-current", "true");
    await page.locator("#localizacao").evaluate((el) => el.scrollIntoView({ block: "start" }));
    await amostrar(page, "A", 2000);
    expect.soft(await final(page, "A"), "A: ativa no fim").toBe("localizacao");
  });

  test("B — pessoa real: sem clicar, roda do rato até a Localização", async ({ page }) => {
    await abrir(page);
    await rodaAte(page, "B");
    await amostrar(page, "B", 800);
    expect.soft(await final(page, "B"), "B: ativa no fim").toBe("localizacao");
  });

  test("C — clique em Avaliações, espera 2 s (fim da conferência do E781), depois scrollIntoView", async ({ page }) => {
    await abrir(page);
    const nav = page.getByTestId("nav-secoes");
    await nav.getByRole("link", { name: /^Avaliações/ }).click();
    await page.waitForTimeout(2000);
    await page.locator("#localizacao").evaluate((el) => el.scrollIntoView({ block: "start" }));
    await amostrar(page, "C", 800);
    expect.soft(await final(page, "C"), "C: ativa no fim").toBe("localizacao");
  });

  test("D — pessoa real logo depois do toque: clique em Avaliações e roda do rato até a Localização", async ({ page }) => {
    await abrir(page);
    const nav = page.getByTestId("nav-secoes");
    await nav.getByRole("link", { name: /^Avaliações/ }).click();
    await rodaAte(page, "D");
    await amostrar(page, "D", 2000);
    expect.soft(await final(page, "D"), "D: ativa no fim").toBe("localizacao");
  });

  test("E — clique na própria aba Localização", async ({ page }) => {
    await abrir(page);
    const nav = page.getByTestId("nav-secoes");
    await nav.getByRole("link", { name: "Localização" }).click();
    await amostrar(page, "E", 1600);
    expect.soft(await final(page, "E"), "E: ativa no fim").toBe("localizacao");
  });
  test("F — pessoa arrasta a barra de rolagem logo depois do toque em Avaliações", async ({ page }) => {
    await abrir(page);
    const barra = await page.evaluate(() => window.innerWidth - document.documentElement.clientWidth);
    console.log(`T88D|F|largura-da-barra|${barra}`);
    test.skip(barra < 4, "o Chromium do laboratório não mostra barra de rolagem clássica");
    const nav = page.getByTestId("nav-secoes");
    await nav.getByRole("link", { name: /^Avaliações/ }).click();
    await page.waitForTimeout(120);
    const x = 1440 - Math.ceil(barra / 2);
    const h = await page.evaluate(() => ({ y: scrollY, total: document.documentElement.scrollHeight, ih: innerHeight }));
    const polegarY = Math.round((h.y / h.total) * h.ih + (h.ih * h.ih) / h.total / 2);
    await page.mouse.move(x, polegarY);
    await page.mouse.down();
    await page.mouse.move(x, polegarY + 60, { steps: 6 });
    await page.mouse.up();
    await page.waitForTimeout(150);
    const larguei = (await estado(page)).y;
    console.log(`T88D|F|larguei|${larguei}`);
    await amostrar(page, "F", 1800);
    const fim = (await estado(page)).y;
    console.log(`T88D|F|FINAL|${JSON.stringify({ larguei, fim })}`);
    expect.soft(Math.abs(fim - larguei), "F: a página fica onde a pessoa a largou").toBeLessThanOrEqual(2);
  });

  test("G — roda do rato a meio do deslize da aba (100 ms depois do toque)", async ({ page }) => {
    await abrir(page);
    const nav = page.getByTestId("nav-secoes");
    await nav.getByRole("link", { name: /^Avaliações/ }).click();
    await page.waitForTimeout(100);
    await page.mouse.wheel(0, -300);
    await page.waitForTimeout(700);
    const parou = (await estado(page)).y;
    await amostrar(page, "G", 1800);
    const fim = (await estado(page)).y;
    console.log(`T88D|G|FINAL|${JSON.stringify({ parou, fim })}`);
    expect.soft(Math.abs(fim - parou), "G: depois da roda, a página não volta a ser puxada").toBeLessThanOrEqual(2);
  });
});
