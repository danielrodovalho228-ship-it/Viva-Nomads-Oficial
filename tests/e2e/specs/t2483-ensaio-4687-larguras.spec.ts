import { test, expect, type Page } from "@playwright/test";
import { authFile } from "../fixtures/auth";

/*
  T2483 — ENSAIO da Pista 3 (só no ramo ens-2483, não vai a PR): #4687 (E1425), telas 6 e 7 a 390 e a 1280 px.
  Tela 6, /dashboard/imoveis/editar: abre logado, h1 "Editar anúncio", cada linha publicada leva ao editor DAQUELA casa,
  a 1.ª linha navega de verdade, sem rolagem lateral, foto (quando há) com altura, o "Anunciar…" visível e não tapado.
  Tela 7, /dashboard/imoveis: sem rolagem lateral; cada linha da ocupação tem a forma "Ocupada até dd/mm/aaaa." e/ou "Livre….".
  A etiqueta @chave-build só serve para o laboratorio-chaves a apanhar.
*/
const SAIDA = "tests/laboratorio/saida";
const LARGURAS = [
  { nome: "390", viewport: { width: 390, height: 844 } },
  { nome: "1280", viewport: { width: 1280, height: 900 } },
];

async function abrir(page: Page, rota: string) {
  const resp = await page.goto(rota, { waitUntil: "domcontentloaded", timeout: 40_000 });
  expect(resp?.status() ?? 0, `HTTP de ${rota}`).toBeLessThan(400);
  expect(new URL(page.url()).pathname, "não cai no login").not.toBe("/auth");
  await page.locator("h1:visible").first().waitFor({ timeout: 30_000 });
  await page.waitForTimeout(600);
}

const sobraLateral = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);

async function livreNoFim(page: Page, sel: string) {
  const el = page.locator(sel).last();
  await el.scrollIntoViewIfNeeded();
  await page.waitForTimeout(300);
  return el.evaluate((n) => {
    const r = n.getBoundingClientRect();
    const t = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    return !!t && (n === t || n.contains(t));
  });
}

for (const L of LARGURAS) {
  test.describe(`T2483 — #4687 telas 6 e 7 a ${L.nome} px @chave-build`, () => {
    test.use({ storageState: authFile("proprietario"), viewport: L.viewport });

    test(`tela 6: escolher a casa (${L.nome})`, async ({ page }) => {
      await abrir(page, "/dashboard/imoveis/editar");
      await expect(page.getByTestId("escolher-casa")).toBeVisible();
      await expect(page.locator("h1:visible").filter({ hasText: "Editar anúncio" }).first()).toBeVisible();
      expect(await sobraLateral(page), "rolagem lateral").toBeLessThanOrEqual(1);
      const linhas = page.getByTestId("escolher-casa-linha");
      const n = await linhas.count();
      const resumo: string[] = [];
      for (let i = 0; i < n; i++) {
        const l = linhas.nth(i);
        const [href, id, texto] = await Promise.all([l.getAttribute("href"), l.getAttribute("data-imovel"), l.innerText()]);
        resumo.push(`${id} → ${href} | ${texto.replace(/\s+/g, " ")}`);
        if (/Editar/.test(texto)) expect(href).toBe(`/dashboard/imoveis/${id}/editar`);
        else expect(texto).toMatch(/Continuar/);
      }
      const fotos = page.getByTestId("escolher-casa-foto");
      for (let i = 0; i < (await fotos.count()); i++) expect((await fotos.nth(i).boundingBox())?.height ?? 0).toBeGreaterThan(40);
      console.log(`[t2483 ${L.nome}] tela 6: ${n} linhas, ${await fotos.count()} fotos\n  ${resumo.join("\n  ")}`);
      await page.screenshot({ path: `${SAIDA}/t2483-tela6-${L.nome}.png`, fullPage: true });
      expect(await livreNoFim(page, '[data-testid="escolher-casa-anunciar"]'), "Anunciar não fica tapado").toBe(true);
      expect(n, "o dono do laboratório tem casa").toBeGreaterThan(0);
      const destino = await linhas.first().getAttribute("href");
      await linhas.first().click();
      await page.waitForURL((u) => u.pathname === new URL(destino!, "http://x").pathname, { timeout: 30_000 });
      await page.locator("h1:visible").first().waitFor({ timeout: 30_000 });
      expect(await page.locator("text=/404|não encontrad/i").count()).toBe(0);
    });

    test(`tela 7: a ocupação em Meus imóveis (${L.nome})`, async ({ page }) => {
      await abrir(page, "/dashboard/imoveis");
      expect(await sobraLateral(page), "rolagem lateral").toBeLessThanOrEqual(1);
      const occ = page.getByTestId("meu-anuncio-ocupacao");
      const textos = await occ.allInnerTexts();
      console.log(`[t2483 ${L.nome}] tela 7: ${textos.length} linhas de ocupação\n  ${textos.join("\n  ")}`);
      for (const t of textos) expect(t).toMatch(/^(Ocupada até \d\d\/\d\d\/\d{4}\.)?( ?Livre [^.]*\.)?$/);
      for (const t of textos) expect(t.trim().length).toBeGreaterThan(0);
      for (let i = 0; i < textos.length; i++) expect((await occ.nth(i).boundingBox())?.width ?? 0).toBeLessThanOrEqual(L.viewport.width);
      await page.screenshot({ path: `${SAIDA}/t2483-tela7-${L.nome}.png`, fullPage: true });
    });
  });
}
