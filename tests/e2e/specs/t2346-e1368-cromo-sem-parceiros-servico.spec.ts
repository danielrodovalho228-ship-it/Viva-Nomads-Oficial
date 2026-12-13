import { test, expect, type Page } from "@playwright/test";

// Asserção restaurada (E1461, Daniel 12/12 — "no site retornar aquele menu que estava antes"): o topo voltou ao celular;
// volta a valer a forma de antes do E1404 (#4548) nas asserções do topo. A barra de baixo segue como o E1404 a deixou.
/*
  T2346 — E1368 (decisão do Daniel, 09/12, com a emenda do mesmo dia): o site público não aponta para os parceiros de
  SERVIÇOS. Em cada página pública, a 390 e a 1280 px, o cabeçalho (o menu do celular aberto, os links do computador)
  e o rodapé:
    - não têm link "Parceiros" nem nenhum destino /parceiros que não seja a entrada do avaliador;
    - têm a entrada do avaliador (/parceiros/avaliadores);
    - não rolam para o lado nem deixam buraco: os itens do menu e da coluna do rodapé ficam contíguos, sem um vazio.
  Visitante sem sessão (o cromo público). Os fluxos logados de parceiro e avaliador não são este cromo.
*/
test.use({ storageState: { cookies: [], origins: [] } });

const PAGINAS = ["/", "/para-proprietarios", "/buscar", "/empresas", "/como-funciona", "/ajuda", "/ajuda/fale-com-a-viva", "/sobre", "/parceiros/avaliadores"];
const AVALIADOR = "/parceiros/avaliadores";

async function hrefsParceiros(page: Page, seletor: string) {
  return page.locator(`${seletor} a[href^="/parceiros"]`).evaluateAll((as) => as.map((a) => new URL((a as HTMLAnchorElement).href).pathname));
}

for (const largura of [390, 1280] as const) {
  test.describe(`${largura} px`, () => {
    test.use({ viewport: { width: largura, height: largura === 390 ? 844 : 900 } });

    for (const caminho of PAGINAS) {
      test(`E1368 ${caminho}: sem parceiros de serviços no cromo; a entrada do avaliador fica`, async ({ page }) => {
        await page.goto(caminho, { waitUntil: "domcontentloaded" });
        await expect(page.locator("footer.vn-rodape")).toBeAttached({ timeout: 20_000 });

        // Cabeçalho: no celular o menu abre; no computador os links estão à vista.
        if (largura === 390) {
          // O clique só abre o menu depois de a página ficar interativa: repete até abrir (sem fechar se já abriu).
          await expect(async () => {
            if (!(await page.getByTestId("nav-menu-lista").isVisible())) await page.getByTestId("nav-menu").click();
            await expect(page.getByTestId("nav-menu-lista")).toBeVisible({ timeout: 2_000 });
          }).toPass({ timeout: 20_000 });
        }
        const topo = largura === 390 ? '[data-testid="nav-menu-lista"]' : '[data-testid="nav-links"]';
        expect(await hrefsParceiros(page, topo), "cabeçalho").toEqual([AVALIADOR]);
        await expect(page.locator(topo).getByRole("link", { name: "Parceiros", exact: true })).toHaveCount(0);

        expect(await hrefsParceiros(page, "footer.vn-rodape"), "rodapé").toEqual([AVALIADOR]);
        await expect(page.locator("footer.vn-rodape").getByRole("link", { name: "Parceiros", exact: true })).toHaveCount(0);
        await expect(page.locator("footer.vn-rodape").getByRole("link", { name: "Ser avaliador" })).toBeVisible();

        // Varredura: sem rolagem lateral; os itens do menu e da coluna do rodapé sem buraco entre eles.
        const lado = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
        expect(lado, "rolagem lateral").toBeLessThanOrEqual(0);
        const avaliadorRodape = page.locator("footer.vn-rodape").getByRole("link", { name: "Ser avaliador" });
        const vizinhos = await avaliadorRodape.evaluate((a) => {
          const item = a.closest("li") ?? a;
          const ant = item.previousElementSibling?.getBoundingClientRect();
          const seg = item.nextElementSibling?.getBoundingClientRect();
          const r = item.getBoundingClientRect();
          return { antes: ant ? Math.round(r.top - ant.bottom) : 0, depois: seg ? Math.round(seg.top - r.bottom) : 0 };
        });
        expect(vizinhos.antes, "sem buraco acima no rodapé").toBeLessThan(32);
        expect(vizinhos.depois, "sem buraco abaixo no rodapé").toBeLessThan(32);

        await page.screenshot({ path: `tests/laboratorio/saida/t2346-${caminho === "/" ? "home" : caminho.replaceAll("/", "_").slice(1)}-${largura}.png`, fullPage: false });
      });
    }
  });
}
