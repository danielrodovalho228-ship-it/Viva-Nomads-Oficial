import { expect, type Page } from "@playwright/test";

/*
  E1390 (busca à FF, 10/12): caminhos da /buscar para os specs.
    - Local e datas: a linha de resumo da barra (barra-abrir) abre UM painel (painel-pilula-busca) com as seções
      painel-pilula-local e painel-pilula-datas (os campos pilula-datas-* seguem com os mesmos testids).
    - Preço, Tipo, Nível e Ordenar saíram da barra: moram na folha "Filtros" (pilula-mais), em seções em sanfona,
      fechadas ao abrir. As opções da folha valem no "Mostrar N imóveis" (aplicar-filtros); a ordenação vale na hora.
    - Quartos e banheiros: a pílula pilula-quartos abre a folha dedicada (folha-quartos, botão aplicar-quartos).
*/

/** A seção da folha "Filtros" onde mora cada opção (pelo prefixo do testid); null = fora das seções (sempre à vista). */
export function secaoDaFaceta(testId: string): string | null {
  if (/^faceta-preco-|^painel-preco/.test(testId)) return "preco";
  if (/^faceta-tipo-|^painel-tipo/.test(testId)) return "tipo";
  if (/^faceta-(quartos-|banheiros-|studio|exato)|^barra-(quartos|banheiros)/.test(testId)) return "quartos";
  if (/^faceta-(comodidade-|home-office|silencioso|so-medida|internet-)|^painel-(comodidades|home-office|internet|garantia-minima)/.test(testId)) return "comodidades";
  if (/^faceta-acessibilidade-|^painel-acessibilidade/.test(testId)) return "acessibilidade";
  if (/^faceta-(nivel-|nota|selo-preco-justo|negocia|pronto|gestor|garantia-)|^painel-(nivel|so-na-viva|garantia)/.test(testId)) return "so-na-viva";
  if (/^faceta-ordem-/.test(testId)) return "ordenar";
  return null;
}

/** Abre a folha "Filtros" (se fechada). */
export async function abrirFolhaFiltros(page: Page) {
  const folha = page.getByTestId("painel-filtros");
  if (!(await folha.isVisible())) {
    await page.getByTestId("pilula-mais").click();
    await expect(folha).toBeVisible();
  }
  return folha;
}

/** Abre a seção da folha (se fechada). */
export async function abrirSecao(page: Page, secao: string) {
  await abrirFolhaFiltros(page);
  const botao = page.getByTestId(`secao-${secao}-abrir`);
  if ((await botao.getAttribute("aria-expanded")) !== "true") await botao.click();
  await expect(botao).toHaveAttribute("aria-expanded", "true");
  return page.getByTestId(`secao-${secao}-corpo`);
}

/** Abre a folha e a seção onde mora a opção; devolve o localizador da opção. */
export async function opcaoDaFolha(page: Page, testId: string) {
  await abrirFolhaFiltros(page);
  const secao = secaoDaFaceta(testId);
  if (secao) await abrirSecao(page, secao);
  return page.getByTestId(testId);
}

/** Escolhe a opção na folha e aplica ("Mostrar N imóveis"); a folha fecha. */
export async function escolherNaFolha(page: Page, ...testIds: string[]) {
  for (const id of testIds) await (await opcaoDaFolha(page, id)).click();
  await page.getByTestId("aplicar-filtros").click();
  await expect(page.getByTestId("painel-filtros")).toBeHidden();
}

/** Abre o painel de local e datas da barra (a linha de resumo). */
export async function abrirLocalEDatas(page: Page) {
  const painel = page.getByTestId("painel-pilula-busca");
  if (!(await painel.isVisible())) await page.getByTestId("barra-abrir").click();
  await expect(painel).toBeVisible();
  return painel;
}

/**
  Abre TODAS as seções da folha "Filtros" (as que estão fechadas; nenhuma fecha). Para os specs antigos que conferem
  opções de várias seções de uma vez: as seções abrem independentes, e abrir todas mostra a folha inteira, como antes.
*/
export async function abrirTodasAsSecoes(page: Page) {
  // Quem chama já abriu a folha (pilula-mais); aqui só se espera por ela — clicar de novo arriscaria fechá-la.
  const folha = page.getByTestId("painel-filtros");
  await expect(folha).toBeVisible();
  const fechadas = folha.locator('[data-testid^="secao-"][data-testid$="-abrir"][aria-expanded="false"]');
  for (let n = await fechadas.count(); n > 0; n = await fechadas.count()) await fechadas.first().click();
  return folha;
}
