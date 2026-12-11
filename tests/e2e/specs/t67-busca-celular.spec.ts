import { test, expect } from "@playwright/test";
import { abrirTodasAsSecoes, opcaoDaFolha } from "../fixtures/busca-folha";

/**
 * T67 — ordem 314f764e (prints 02, 03, 04): busca no celular.
 *  1. Topo com busca por cidade/bairro/endereço e botão de filtros; total de imóveis.
 *  2. Painel de filtros (preço, quartos, aceita pets, home office) com
 *     "Mostrar N imóveis"; aplicar volta à lista já filtrada (e a URL guarda).
 *  3. Cards com foto, preço/mês, quartos/banheiros e bairro.
 * 360/390 px sem rolagem lateral.
 * E82-A: o topo é a mesma linha de pílulas em toda largura (sem bloco só do celular); "Mais filtros" abre a folha e
 * mostra "(N)" com filtros da folha ligados; o preço aparece como valor da pílula "Preço".
 * E1390 (busca à FF, 10/12): o topo é a barra (voltar · local e resumo · Filtros) e a linha de controles; o botão
 * Filtros mostra o número de filtros ligados no selo (data-n); Preço, Tipo e Nível moram na folha "Filtros".
 */
test.describe("T67 — Busca no celular", () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  for (const largura of [360, 390]) {
    test(`${largura} px: topo com busca e filtros, sem rolagem lateral`, async ({ page }) => {
      await page.setViewportSize({ width: largura, height: 844 });
      await page.goto("/buscar", { waitUntil: "networkidle" });
      const topo = page.getByTestId("linha-pilulas");
      await expect(topo).toBeVisible();
      // Asserção alterada (E1390, 10/12): a busca por local é a linha de resumo da barra (a pílula Local saiu).
      await expect(topo.getByTestId("barra-abrir")).toBeVisible();
      await expect(topo.getByTestId("barra-local")).toBeVisible();
      await expect(topo.getByTestId("pilula-mais")).toBeVisible();
      await expect(page.getByTestId("titulo-busca")).toContainText(/\d+ imóve(l|is)/);
      const sobra = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(sobra).toBeLessThanOrEqual(1);
      await page.screenshot({ path: `tests/laboratorio/saida/t67-busca-${largura}.png` });
    });
  }

  test("390 px: painel de filtros conta antes de aplicar e volta à lista filtrada", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/buscar", { waitUntil: "networkidle" });
    const totalAntes = Number((await page.getByTestId("titulo-busca").innerText()).match(/\d+/)?.[0]);

    await page.getByTestId("pilula-mais").click();
    const painel = page.getByRole("dialog", { name: "Filtros" });
    await expect(painel).toBeVisible();
    // Asserção alterada (E1390, 10/12): as seções abrem em sanfona (fechadas ao abrir) — abre-se todas para ver a folha inteira.
    await abrirTodasAsSecoes(page);
    for (const t of ["Quartos", "Aceita pets", "Para trabalhar de casa"]) await expect(painel).toContainText(t);
    // E105: cada conteúdo num lugar só.
    // Asserção alterada (E1390, 10/12): Preço, Tipo e Nível saíram das pílulas de cima e moram SÓ na folha — a folha tem
    // as seções e a barra não tem mais as pílulas.
    for (const t of ["Preço", "Tipo de imóvel"]) await expect(painel.getByRole("button", { name: t, exact: true })).toBeVisible();
    for (const id of ["pilula-preco", "pilula-tipo", "pilula-nivel"]) await expect(page.getByTestId(id)).toHaveCount(0);
    // E1778 (asserção alterada): pelo I1 (PR 4334, opção (a) do coordenador, 03/12) a duração mora só na pílula Datas;
    // o grupo "Estadia" saiu da folha. Antes esta folha exigia "Estadia".
    for (const t of ["Estadia"]) await expect(painel).not.toContainText(t);
    await expect(painel.getByTestId("aplicar-filtros")).toHaveText(`Mostrar ${totalAntes} ${totalAntes === 1 ? "imóvel" : "imóveis"}`);
    await painel.screenshot({ path: "tests/laboratorio/saida/t67-painel-390.png" });

    // Faceta sem imóvel fica desabilitada (contagem 0): sem imóvel com 2+ quartos nesta base, não há o que filtrar.
    // Asserção alterada (E1390, 10/12): os quartos são a barra segmentada da seção "Quartos e banheiros" (rádio 2+).
    const doisMais = painel.getByTestId("faceta-quartos-2");
    test.skip(await doisMais.isDisabled(), "Sem imóvel com 2+ quartos nesta base.");
    await doisMais.click();
    const rotulo = await painel.getByTestId("aplicar-filtros").innerText();
    const n = Number(rotulo.match(/\d+/)?.[0] ?? 0);
    expect(n).toBeLessThanOrEqual(totalAntes);
    await painel.getByTestId("aplicar-filtros").click();

    await expect(painel).toHaveCount(0);
    await expect(page.getByTestId("titulo-busca")).toContainText(`${n} ${n === 1 ? "imóvel" : "imóveis"}`);
    // E105: o preço não está mais nesta folha (só na pílula "Preço"); os quartos contam no "(N)" de "Mais filtros".
    // Asserção alterada (E1390, 10/12): o preço aparece na linha de resumo da barra (vazio = "Adicionar preço"); o "(N)"
    // virou o selo numérico do botão Filtros (data-n).
    // Asserção alterada (E1397, 11/12): o resumo da barra segue o app real — "·" entre as partes e "Adicionar orçamento".
    await expect(page.getByTestId("barra-resumo")).toContainText("Adicionar orçamento");
    await expect(page.getByTestId("pilula-mais")).toHaveAttribute("data-n", "1");
    await expect(page.getByTestId("pilula-mais")).toContainText("1");
    await expect(page).toHaveURL(/quartos=2/);
    await expect(page).not.toHaveURL(/preco=/);

    // Cards: foto, preço por mês, quartos/banheiros e bairro.
    const cartoes = page.locator('a[href^="/imoveis/"]');
    await expect(cartoes).toHaveCount(n);
    const primeiro = cartoes.first();
    await expect(primeiro.locator("img").first()).toBeVisible();
    // Asserção alterada (E1358, 07/12): o cartão mostra o total único a negrito (sem "/mês") e quartos · banheiros
    // numa linha só, à direita do total (cartao-quartos-banheiros, antes card-quartos).
    await expect(primeiro.getByTestId("cartao-preco-total")).toContainText("R$");
    await expect(primeiro).toContainText(/\d+ quartos?/);
    await expect(primeiro).toContainText(/\d+ banheiros?/);
    for (const q of await page.getByTestId("cartao-quartos-banheiros").allInnerTexts()) expect(Number(q.match(/\d+/)?.[0])).toBeGreaterThanOrEqual(2);
    await page.screenshot({ path: "tests/laboratorio/saida/t67-lista-filtrada-390.png", fullPage: false });
  });

  test("390 px: Esc fecha o painel sem aplicar o rascunho", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/buscar", { waitUntil: "networkidle" });
    await page.getByTestId("pilula-mais").click();
    const painel = page.getByRole("dialog", { name: "Filtros" });
    // Pista 3 (ORDEM-DUET-2302): na folha do E1390 as opções moram em seções fechadas ao abrir (fora delas só as duas
    // caixas rápidas, que no catálogo do laboratório podem estar ambas em cinza) — abre-se as seções antes de procurar.
    await abrirTodasAsSecoes(page);
    // Qualquer faceta com imóvel serve para o rascunho (as de contagem 0 ficam desabilitadas).
    const faceta = painel.locator('button[data-testid^="faceta-"]:not([disabled])').first();
    await expect(faceta).toBeVisible();
    await faceta.click();
    // Asserção alterada (E1395, 11/12): a 1ª faceta é agora um segmento do Preço (rádio do mockup do E1390) — escolhido = aria-checked;
    // os chips seguem com aria-pressed.
    await expect.poll(() => faceta.evaluate((e) => e.getAttribute("aria-pressed") ?? e.getAttribute("aria-checked"))).toBe("true");
    await page.keyboard.press("Escape");
    await expect(painel).toHaveCount(0);
    // Asserção alterada (E1390, 10/12): o botão Filtros não tem mais "(N)" nem aria-pressed — sem filtro ligado, o selo
    // some (data-n 0) e o nome é só "Filtros".
    await expect(page.getByTestId("pilula-mais")).toHaveAttribute("data-n", "0");
    await expect(page.getByTestId("pilula-mais")).toHaveAccessibleName("Filtros");
    await expect(page).toHaveURL(/\/buscar$/);
  });

  test("link com filtros (atalho da home) abre o celular já filtrado", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/buscar?pet=1", { waitUntil: "networkidle" });
    // E82-A: sem resumo de filtros no topo — "Mais filtros (1)" e o chip ligado na folha.
    // Asserção alterada (E1390, 10/12): o "(1)" virou o selo numérico do botão Filtros.
    await expect(page.getByTestId("pilula-mais")).toHaveAttribute("data-n", "1");
    await expect(page.getByTestId("pilula-mais")).toContainText("1");
    await page.getByTestId("pilula-mais").click();
    await expect(page.getByRole("dialog", { name: "Filtros" }).getByRole("button", { name: "Aceita pets", exact: true })).toHaveAttribute("aria-pressed", "true");
  });

  // Asserção alterada (E1390, 10/12): o Preço saiu da linha — mora na seção Preço da folha "Filtros", com as mesmas faixas.
  test("1280 px: a mesma linha de pílulas; Preço abre o painel com as faixas", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto("/buscar", { waitUntil: "networkidle" });
    // E82-A: sem bloco só do celular nem busca compacta no cabeçalho — a mesma linha em toda largura.
    await expect(page.getByTestId("linha-pilulas")).toBeVisible();
    // Asserção alterada (E1390, 10/12): a faixa mora na seção Preço da folha "Filtros" (faceta-preco-*).
    const faixa = await opcaoDaFolha(page, "faceta-preco-5000");
    await expect(page.getByTestId("secao-preco-corpo")).toBeVisible();
    // Asserção alterada (E1395, 11/12): o segmento do mockup do E1390 diz só "5.000" (o 1º diz "Até 2.500"; o último é "5.000+").
    await expect(faixa).toHaveText("5.000");
    await expect(page.getByTestId("faceta-preco-2500")).toHaveText("Até 2.500");
  });
});
