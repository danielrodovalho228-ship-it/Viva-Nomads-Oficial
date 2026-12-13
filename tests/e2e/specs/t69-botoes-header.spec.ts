import { test, expect, type Page } from "@playwright/test";
import { authFile } from "../fixtures/auth";
import { comPrecos } from "../fixtures/precos";
import { comServicos } from "../fixtures/servicos-publicos";

/**
 * T69 — ordem c67e818f: header e botões.
 *  1. Desktop (1280–1920): o logo nunca encosta nos links (≥ 24 px de folga), os
 *     links não encostam nos botões e "Entrar" fica numa linha só.
 *  2. Abaixo de 1024 px: menu hambúrguer, sem links espremidos ao lado do logo.
 *  E176 (PUBLICO-A): Imóveis · Anunciar · Empresas + "Fale com a Viva" em texto + Entrar.
 *  3. Nas páginas públicas, a 360/390/768/1280 px: nenhum botão quebra o texto
 *     nem estoura a caixa ou a tela; todos com cantos de 8 px e semibold; os
 *     preenchidos só no verde-marca (primário) ou branco (secundário/inverso).
 *  4. Foco pelo teclado mostra o anel.
 *  Exceção declarada (ORDEM-DUET-1832, decisão do coordenador; mockup aprovado do E1311): em /auth, e só aí, o
 *  "Continuar" da tela de entrada (data-testid="entrada-continuar") é uma pílula — cantos de pelo menos metade da
 *  altura. Continua semibold e verde-marca. Os outros botões de /auth e de todas as páginas seguem com 8 px.
 *  Exceção declarada (E1373, decisão do Gerente 10/12): em /buscar, e só aí, a pílula flutuante do mapa
 *  (data-testid="pilula-mapa-flutuante", só abaixo de 1024 px) é pílula — cantos de pelo menos metade da altura —,
 *  branca, semibold e com contorno. Nenhum outro botão entra nesta exceção; a regra dos 8 px segue para o resto.
 */
const PRIMARIO = "rgb(28, 107, 58)";
const PAGINAS = ["/", "/buscar", "/como-funciona", "/para-proprietarios", ...comPrecos("/precos"), "/empresas", ...comServicos("/parceiros"), "/pedidos/novo", "/auth"];

async function medirHeader(page: Page) {
  return page.evaluate(() => {
    const r = (el: Element | null) => (el ? el.getBoundingClientRect() : null);
    const header = document.querySelector("header")!;
    const logo = header.querySelector('a[data-logo]');
    const links = header.querySelector('[data-testid="nav-links"]');
    const acoes = header.querySelector('[data-testid="nav-acoes"]');
    const linksVisiveis = links && getComputedStyle(links).display !== "none";
    const primeiro = links?.querySelector("a, button") ?? null;
    const filhos = linksVisiveis ? Array.from(links!.children).map((c) => c.getBoundingClientRect()) : [];
    const botoes = acoes ? Array.from(acoes.querySelectorAll("a")).map((a) => ({ texto: a.textContent?.trim(), h: a.getBoundingClientRect().height, sobra: a.scrollWidth - a.clientWidth })) : [];
    return {
      linksVisiveis,
      logoDir: r(logo)!.right,
      primeiroEsq: primeiro ? r(primeiro)!.left : null,
      ultimoDir: filhos.length ? Math.max(...filhos.map((f) => f.right)) : null,
      acoesEsq: acoes && getComputedStyle(acoes).display !== "none" ? r(acoes)!.left : null,
      acoesDir: acoes && getComputedStyle(acoes).display !== "none" ? r(acoes)!.right : null,
      botoes,
      larguraTela: window.innerWidth,
      rolagem: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    };
  });
}

test.describe("T69 — header e botões padronizados", () => {
  for (const largura of [1280, 1366, 1440, 1920]) {
    test(`header a ${largura}px: logo com folga, links e botões sem encostar nem quebrar`, async ({ page }) => {
      await page.setViewportSize({ width: largura, height: 900 });
      await page.goto("/", { waitUntil: "networkidle" });
      const m = await medirHeader(page);
      expect(m.linksVisiveis).toBe(true);
      expect(m.primeiroEsq! - m.logoDir, "folga logo → primeiro link").toBeGreaterThanOrEqual(24);
      expect(m.acoesEsq! - m.ultimoDir!, "folga links → botões").toBeGreaterThanOrEqual(16);
      expect(m.acoesDir!).toBeLessThanOrEqual(m.larguraTela);
      expect(m.botoes.map((b) => b.texto)).toEqual(["Fale com a Viva", "Entrar"]);
      for (const b of m.botoes) {
        expect(b.h, `${b.texto} numa linha`).toBeLessThanOrEqual(44);
        expect(b.sobra, `${b.texto} sem estourar`).toBeLessThanOrEqual(0);
      }
      expect(m.rolagem).toBeLessThanOrEqual(1);
      if (largura === 1280) await page.locator("header").first().screenshot({ path: "tests/laboratorio/saida/t69-header-1280.png" });
    });
  }

  test("E176 (PUBLICO-A): Imóveis · Anunciar · Empresas + Fale com a Viva + Entrar; sem 'Mais' nem Favoritos", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto("/", { waitUntil: "networkidle" });
    const header = page.locator("header").first();
    // Asserção alterada (E1368, decisão do Daniel 09/12; Gerente 09/12): "Parceiros" sai do menu público; entra "Para avaliadores".
    await expect(header.getByTestId("nav-links").getByRole("link")).toHaveText(["Imóveis", "Para proprietários", "Empresas", "Para avaliadores", ...comPrecos("Planos")]);
    await expect(header.getByTestId("nav-fale-com-a-viva")).toHaveText("Fale com a Viva");
    await expect(header.getByTestId("nav-entrar")).toHaveText("Entrar");
    await expect(header.getByRole("button", { name: "Mais" })).toHaveCount(0);
    await expect(header.getByTestId("link-favoritos")).toHaveCount(0);
  });

  for (const largura of [768, 900, 1000]) {
    test(`header a ${largura}px: menu hambúrguer, logo sem nada encostado`, async ({ page }) => {
      await page.setViewportSize({ width: largura, height: 900 });
      await page.goto("/", { waitUntil: "networkidle" });
      const m = await medirHeader(page);
      expect(m.linksVisiveis).toBe(false);
      await expect(page.getByRole("button", { name: "Abrir menu" })).toBeVisible();
      await page.getByRole("button", { name: "Abrir menu" }).click();
      await expect(page.getByTestId("nav-menu-lista").getByRole("link", { name: "Para proprietários" })).toBeVisible();
      await expect(page.getByTestId("nav-menu-lista").getByRole("link", { name: "Entrar" })).toBeVisible();
      expect(m.rolagem).toBeLessThanOrEqual(1);
    });
  }

  // Um teste por página e largura: se uma rota travar (compilação fria no lab), só ela falha e o nome do teste diz qual.
  for (const largura of [360, 390, 768, 1280]) {
    for (const rota of PAGINAS) {
      test(`botões de ${rota} a ${largura}px: uma linha, sem estourar, mesmo padrão`, async ({ page }) => {
        test.setTimeout(90_000);
        await page.setViewportSize({ width: largura, height: 900 });
        // Sem esperar "load" nem "networkidle": o mapa de /buscar e os pings seguram a rede além do limite.
        // Aquece a rota pelo servidor (sem navegador) e registra o tempo: se travar de novo, o log do lab diz se foi o servidor ou o navegador.
        const t0 = Date.now();
        const aquecimento = await page.request.get(rota, { timeout: 60_000 }).catch(() => null);
        const servidorMs = Date.now() - t0;
        await page.goto(rota, { waitUntil: "domcontentloaded", timeout: 60_000 });
        test.info().annotations.push({ type: "tempo", description: `${rota} ${largura}px: servidor ${servidorMs} ms (HTTP ${aquecimento?.status() ?? "sem resposta"}), página ${Date.now() - t0} ms` });
        await page.locator("[data-cta]").first().waitFor({ state: "attached", timeout: 10_000 }).catch(() => undefined);
        // Abre o menu mobile do header (se a página tiver o header público) para medir os botões dele também.
        // Só clica no botão visível (a 768 px podem existir dois "Abrir menu", um escondido).
        const menu = page.getByRole("button", { name: "Abrir menu" }).locator("visible=true");
        if (largura < 1024 && (await menu.count())) await menu.first().click({ timeout: 5_000 });
        const r = await page.evaluate(() => {
          const out: { txt: string; prob?: string; estilo?: string; pilula?: string; pilulaMapa?: string }[] = [];
          for (const el of Array.from(document.querySelectorAll<HTMLElement>("[data-cta]"))) {
            const b = el.getBoundingClientRect();
            if (!b.width || !b.height || getComputedStyle(el).visibility === "hidden") continue;
            const cs = getComputedStyle(el);
            const txt = (el.textContent ?? "").trim().slice(0, 40);
            const linhaUnica = cs.whiteSpace === "nowrap" && b.height <= 60;
            const estoura = el.scrollWidth - el.clientWidth > 1 || b.left < -1 || b.right > window.innerWidth + 1;
            if (!linhaUnica) out.push({ txt, prob: `quebra (h=${Math.round(b.height)})` });
            if (estoura) out.push({ txt, prob: `estoura (sw=${el.scrollWidth} cw=${el.clientWidth} l=${Math.round(b.left)} r=${Math.round(b.right)})` });
            if (location.pathname === "/auth" && el.dataset.testid === "entrada-continuar") {
              out.push({ txt, pilula: `${cs.backgroundColor}|${cs.borderTopLeftRadius}|${cs.fontWeight}|${b.height}` });
              continue;
            }
            // Exceção nomeada E1373 (Gerente 10/12): só a pílula do mapa, só em /buscar.
            if (location.pathname === "/buscar" && el.dataset.testid === "pilula-mapa-flutuante") {
              out.push({ txt, pilulaMapa: `${cs.backgroundColor}|${cs.borderTopLeftRadius}|${cs.fontWeight}|${b.height}|${cs.borderTopWidth}` });
              continue;
            }
            out.push({ txt, estilo: `${cs.backgroundColor}|${cs.borderTopLeftRadius}|${cs.fontWeight}` });
          }
          return out;
        });
        const problemas = r.filter((x) => x.prob).map((x) => `"${x.txt}": ${x.prob}`);
        expect(problemas, "botões que quebram/estouram").toEqual([]);
        for (const e of new Set(r.filter((x) => x.estilo).map((x) => x.estilo!))) {
          const [bg, raio, peso] = e.split("|");
          expect(raio, e).toBe("8px");
          expect(peso, e).toBe("600");
          expect([PRIMARIO, "rgb(255, 255, 255)", "rgba(0, 0, 0, 0)"], e).toContain(bg);
        }
        // A exceção do "Continuar" (ORDEM-DUET-1832): só em /auth, e lá ele tem de ser pílula, semibold e verde-marca.
        const pilulas = r.filter((x) => x.pilula).map((x) => x.pilula!);
        if (rota === "/auth") expect(pilulas.length, "o Continuar da tela de entrada foi medido").toBeGreaterThan(0);
        else expect(pilulas, "a exceção da pílula não vale fora de /auth").toEqual([]);
        for (const e of pilulas) {
          const [bg, raio, peso, altura] = e.split("|");
          expect(parseFloat(raio), `Continuar em pílula: ${e}`).toBeGreaterThanOrEqual(parseFloat(altura) / 2);
          expect(peso, e).toBe("600");
          expect(bg, e).toBe(PRIMARIO);
        }
        // A exceção da pílula do mapa (E1373, Gerente 10/12): só em /buscar abaixo de 1024 px; pílula branca, semibold, com contorno.
        const pilulasMapa = r.filter((x) => x.pilulaMapa).map((x) => x.pilulaMapa!);
        if (rota !== "/buscar" || largura >= 1024) expect(pilulasMapa, "a exceção da pílula do mapa só vale em /buscar abaixo de 1024 px").toEqual([]);
        expect(pilulasMapa.length, "uma pílula do mapa, no máximo").toBeLessThanOrEqual(1);
        for (const e of pilulasMapa) {
          const [bg, raio, peso, altura, contorno] = e.split("|");
          expect(parseFloat(raio), `pílula do mapa em pílula: ${e}`).toBeGreaterThanOrEqual(parseFloat(altura) / 2);
          expect(peso, e).toBe("600");
          expect(bg, e).toBe("rgb(255, 255, 255)");
          expect(parseFloat(contorno), `pílula do mapa com contorno: ${e}`).toBeGreaterThan(0);
        }
      });
    }
  }

  test("foco pelo teclado mostra o anel no botão primário", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto("/", { waitUntil: "networkidle" });
    const cta = page.locator("header").getByTestId("nav-entrar");
    await cta.focus();
    await page.keyboard.press("Shift+Tab");
    await page.keyboard.press("Tab");
    await expect(cta).toBeFocused();
    const sombra = await cta.evaluate((el) => getComputedStyle(el).boxShadow);
    expect(sombra).not.toBe("none");
  });

  test("prints: home a 1280 e 390", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto("/", { waitUntil: "networkidle" });
    await page.screenshot({ path: "tests/laboratorio/saida/t69-home-1280.png" });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/para-proprietarios", { waitUntil: "networkidle" });
    await page.screenshot({ path: "tests/laboratorio/saida/t69-proprietarios-390.png" });
  });

  // ASSERÇÃO ALTERADA (E1427, menu único): o "Meu painel" saiu; logado, o topo tem a faixa (sino · foto · ≡).
  test.describe("0ee6d5f6 — header logado: a faixa da sessão com a foto, logo à esquerda e respiro", () => {
    test.use({ storageState: authFile("proprietario") });
    for (const largura of [1280, 1440, 1920]) {
      test(`logado a ${largura}px`, async ({ page }) => {
        await page.setViewportSize({ width: largura, height: 900 });
        await page.goto("/", { waitUntil: "networkidle" });
        const painel = page.locator("header").getByTestId("faixa-sessao");
        await expect(painel).toBeVisible({ timeout: 15_000 });
        await expect(painel.getByTestId("abrir-menu-unico")).toBeVisible();
        await expect(painel.getByTestId("faixa-foto").locator("img, span").first(), "avatar (foto ou iniciais)").toBeVisible();
        const m = await medirHeader(page);
        expect(m.logoDir - 0, "logo perto da borda esquerda").toBeLessThanOrEqual(260);
        // Prompt 47 (grade de 4 px): o respiro do cabeçalho é gap-8 (32 px) até 1440 px e gap-12 (48 px) a partir de 1536 px.
        expect(m.primeiroEsq! - m.logoDir, "folga logo → links").toBeGreaterThanOrEqual(32);
        expect(m.acoesEsq! - m.ultimoDir!, "folga links → ações").toBeGreaterThanOrEqual(24);
        expect(m.acoesDir!).toBeLessThanOrEqual(largura - 30);
        expect(m.rolagem).toBeLessThanOrEqual(1);
        if (largura === 1440) await page.locator("header").first().screenshot({ path: "tests/laboratorio/saida/t69-header-logado-1440.png" });
      });
    }
  });
});
