import { test, expect, type Page } from "@playwright/test";

/*
  T9624 — item 55: a página 404 mostra o cabeçalho uma vez e o rodapé uma vez, a 390 e a 1280 px.
  O not-found.tsx da raiz traz a casca própria (a raiz não tem casca). As páginas do (public) que chamavam notFound()
  sem um not-found.tsx dentro do grupo caíam nesse da raiz DENTRO do layout público: dois cabeçalhos, dois rodapés,
  duas barras de abas. As rondas de prova acusaram-no na rota do anúncio novo e na ligação antiga do perfil.
  @criticos (decisão do Gerente, #4900): corre na prévia de todo PR, não só no laboratório.
  Conta-se no DOM (não só o visível): o cabeçalho do site (topo-publico), o rodapé, o <main> e o h1 da 404.
*/
const ID_INEXISTENTE = "00000000-0000-4000-8000-000000000055";
const ROTAS = [
  "/pagina-que-nao-existe-t9624", // ligação sem rota: a 404 da raiz, com a casca própria
  `/anuncio-novo/${ID_INEXISTENTE}`, // a rota do anúncio novo
  `/imoveis/${ID_INEXISTENTE}`, // a ligação do anúncio (reescrita para o anúncio novo quando ele está ligado)
  `/proprietario/${ID_INEXISTENTE}`, // a ligação antiga do perfil (o espelho «Como os outros veem você»)
  "/guias/guia-que-nao-existe-t9624",
  "/cidades/cidade-que-nao-existe-t9624",
];

async function contar(page: Page) {
  return page.evaluate(() => ({
    cabecalho: document.querySelectorAll('[data-testid="topo-publico"]').length,
    rodape: document.querySelectorAll("footer").length,
    main: document.querySelectorAll("main").length,
    h1: Array.from(document.querySelectorAll("h1")).filter((h) => h.textContent?.trim() === "Página não encontrada").length,
    cabecalhoVisivel: Array.from(document.querySelectorAll("header")).filter((h) => (h as HTMLElement).offsetParent !== null || getComputedStyle(h).position === "fixed" || getComputedStyle(h).position === "sticky").filter((h) => h.getBoundingClientRect().height > 0).length,
    rodapeVisivel: Array.from(document.querySelectorAll("footer")).filter((f) => f.getBoundingClientRect().height > 0).length,
  }));
}

for (const [largura, altura] of [[390, 844], [1280, 900]] as const) {
  test.describe(`T9624 — 404 com a casca uma vez a ${largura} px @criticos`, () => {
    test.use({ viewport: { width: largura, height: altura } });
    for (const rota of ROTAS) {
      test(`${rota}: um cabeçalho, um rodapé`, async ({ page }) => {
        const r = await page.goto(rota, { waitUntil: "domcontentloaded" });
        expect(r?.status(), "responde 404").toBe(404);
        await expect(page.getByTestId("nao-encontrada-anunciar")).toBeVisible({ timeout: 30_000 });
        const n = await contar(page);
        expect(n, `contagem em ${rota} a ${largura} px`).toEqual({ cabecalho: 1, rodape: 1, main: 1, h1: 1, cabecalhoVisivel: 1, rodapeVisivel: 1 });
        await expect(page.getByTestId("topo-publico")).toBeVisible();
        await expect(page.locator("footer")).toBeVisible();
        // Pista 3 (#4900, W1–W14): o metadata e o miolo da 404 em cada rota, não só na da raiz.
        await expect(page).toHaveTitle(/Página não encontrada/);
        const robots = await page.locator('meta[name="robots"]').evaluateAll((ms) => ms.map((m) => m.getAttribute("content") ?? ""));
        expect(robots.length, "há meta robots").toBeGreaterThan(0);
        for (const c of robots) expect(c, "só o noindex do Next, sem o index, follow da raiz").toMatch(/noindex/);
        // robots: null corta o robots da raiz (src/app/layout.tsx: googleBot max-image-preview); sem ele, a 404 herda-o.
        // /cidades/<x> fora do IBGE tem generateMetadata próprio (só o título) e herda o googlebot da raiz antes da 404:
        // é anterior ao item 55 e fica registado à parte (Dúvidas do #4900), não é o metadata da 404.
        if (!rota.startsWith("/cidades/")) await expect(page.locator('meta[name="googlebot"]'), "a 404 não herda o robots da raiz").toHaveCount(0);
        await expect(page.locator('svg[data-ilustracao="caminho"]')).toHaveCount(1);
        await expect(page.getByText("Não encontramos esta página. Já que você está aqui, veja estes imóveis disponíveis.")).toBeVisible();
        await expect(page.getByTestId("nao-encontrada-busca")).toBeVisible();
        expect(await page.evaluate(() => [...document.scripts].filter((s) => (s.textContent ?? "").startsWith("document.addEventListener(\"input\"") && (s.textContent ?? "").includes("nao-encontrada-local")).length), "a guarda da busca (E1019) uma vez").toBe(1);
        await expect(page.getByTestId("nao-encontrada-anunciar")).toHaveAttribute("href", "/para-proprietarios");
        await expect(page.getByTestId("nao-encontrada-ajuda")).toHaveAttribute("href", "/ajuda");
      });
    }
  });
}
