import { test, expect, type Page } from "@playwright/test";
import { authFile } from "../fixtures/auth";

/*
  Ordem 9f3085d8 → Prompt 42, item 2: as telas logadas abrem com o título em texto (h1 + subtítulo), SEM a capa
  fotográfica que ocupava um quarto da tela sem informação. Continua: sem rolagem horizontal e grades de cards com
  número par de colunas. Desktop (1440) e mobile (390).

  Exceção nomeada (ORDEM-DUET-2252): E1361, decisão do Daniel (07/12): "a página passa a mostrar a conta em 3 cenários".
  Na página /dashboard/simulador (o caminho de facto mostrado; /dashboard/roi-imovel leva para lá, E294), e só aí, a grade dos Cenários (a lista direta da secção data-testid="sim-cenarios", com os 3
  cartões sim-cenario Conservador, Realista e Otimista, nesta ordem) pode ter 3 colunas. Nenhuma outra grade entra nesta
  exceção; a regra par segue para o resto (como a exceção da pílula do mapa na t69).
*/
const DONO = ["/dashboard/imoveis", "/dashboard/leads", "/dashboard/pedidos-cidade", "/dashboard/fechamento", "/dashboard/contratos", "/dashboard/garantias", "/dashboard/conta", "/dashboard/verificacao", "/dashboard/notificacoes", "/dashboard/solicitacoes", "/dashboard/ferramentas", "/dashboard/simulador", "/dashboard/roi-imovel", "/dashboard/orcamentos"];
const MORADOR = ["/dashboard/favoritos", "/dashboard/buscas", "/dashboard/pedidos", "/dashboard/candidaturas", "/dashboard/locacoes", "/dashboard/avaliacoes", "/dashboard/indicacoes", "/dashboard/comparar"];

async function conferirTitulo(page: Page, rota: string, largura: number) {
  await page.goto(rota, { waitUntil: "domcontentloaded" });
  // Servidor do laboratório começa frio: a 1ª tela leva mais que as seguintes.
  await expect(page.locator("main h1:visible").first(), `${rota}: título`).toBeVisible({ timeout: 45_000 });
  await expect(page.locator('[data-testid="painel-capa"]')).toHaveCount(0); // sem capa de foto
  const sobra = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(sobra, `${rota}: rolagem horizontal`).toBeLessThanOrEqual(1);
  // Grades do conteúdo: 1 coluna (empilhado) ou número par de colunas — nunca 3, 5…
  // (campos de formulário ficam de fora: são linhas de inputs, não grades de cards).
  const { impares, isentas, pagina } = await page.locator("main").first().evaluate((main) => {
    // A página de facto mostrada (como a exceção da pílula na t69): /dashboard/roi-imovel redireciona para o simulador.
    const paginaAtual = location.pathname;
    // Exceção nomeada (ORDEM-DUET-2252, E1361): só a grade dos 3 cenários do simulador.
    const ehGradeDosCenarios = (el: HTMLElement) =>
      paginaAtual === "/dashboard/simulador" &&
      el.tagName === "UL" &&
      el.parentElement?.dataset.testid === "sim-cenarios" &&
      el.children.length === 3 &&
      [...el.children].every((c) => c.matches('li[data-testid="sim-cenario"]')) &&
      [...el.children].map((c) => c.querySelector("p")?.textContent?.trim()).join("|") === "Conservador|Realista|Otimista";
    const grades = [...main.querySelectorAll<HTMLElement>("*")]
      .filter((el) => getComputedStyle(el).display === "grid" && !el.closest("form") && el.offsetParent !== null)
      // Linha só de campos (label/input/select) é formulário, não grade de cards.
      .filter((el) => ![...el.children].every((c) => c.matches("label, input, select, textarea")))
      .map((el) => ({ cols: getComputedStyle(el).gridTemplateColumns.split(" ").filter(Boolean).length, cls: el.className, cenarios: ehGradeDosCenarios(el) }));
    return {
      impares: grades.filter((g) => g.cols > 1 && g.cols % 2 === 1 && !(g.cenarios && g.cols === 3)),
      isentas: grades.filter((g) => g.cenarios && g.cols === 3).length,
      pagina: paginaAtual,
    };
  });
  expect(impares, `${rota}: grade com colunas ímpares`).toEqual([]);
  // A exceção é medida onde vale (o simulador abre com o exemplo, logo com os cenários) e não aparece em mais lado nenhum.
  if (pagina === "/dashboard/simulador" && largura === 1440) expect(isentas, `${rota}: a grade dos 3 cenários foi medida`).toBe(1);
  else expect(isentas, `${rota}: a exceção dos cenários não vale aqui`).toBe(0);
}

for (const [persona, rotas] of [["proprietario", DONO], ["inquilino", MORADOR]] as const) {
  test.describe(`painel ${persona}`, () => {
    test.use({ storageState: authFile(persona) });
    for (const largura of [1440, 390]) {
      test(`título em texto, sem capa de foto, em todas as telas — ${largura}px`, async ({ page }) => {
        test.setTimeout(240_000);
        await page.setViewportSize({ width: largura, height: largura > 500 ? 900 : 844 });
        for (const rota of rotas) await conferirTitulo(page, rota, largura);
      });
    }
  });
}
