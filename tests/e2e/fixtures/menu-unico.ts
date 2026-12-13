import { expect, type Locator, type Page } from "@playwright/test";

/*
  E1427 — o menu único nas specs: o ≡ da faixa abre o painel pela direita (vai para o <body>, por isso o painel visível
  procura-se na página inteira). Uma folha de um grupo abre-se com o grupo (acordeão).
*/

/** O painel aberto (há um por faixa — computador, celular e app —, só um visível). */
export const painelMenu = (page: Page): Locator => page.locator("[data-testid='menu-unico-painel']:visible");

/** Abre o menu pelo ≡ da faixa visível (ou da faixa dentro de `dentro`). */
export async function abrirMenuUnico(page: Page, dentro?: Locator): Promise<Locator> {
  const abrir = (dentro ?? page).locator("[data-testid='abrir-menu-unico']:visible").first();
  await expect(abrir).toBeVisible({ timeout: 30_000 });
  await abrir.click();
  await expect(painelMenu(page)).toBeVisible();
  return painelMenu(page);
}

/** Os nomes dos itens de primeiro nível da lista de trabalho, na ordem. */
export async function gruposDoMenu(page: Page): Promise<string[]> {
  return painelMenu(page).getByTestId("menu-unico-trabalho").locator(":scope > li > * span.block.font-semibold").allTextContents();
}

/** Abre o grupo `id` e devolve a lista das folhas. */
export async function abrirGrupo(page: Page, id: string): Promise<Locator> {
  const p = painelMenu(page);
  const g = p.getByTestId(`menu-unico-grupo-${id}`);
  if ((await g.getAttribute("aria-expanded")) !== "true") await g.click();
  return p.getByTestId(`menu-unico-filhos-${id}`);
}

/** O link de um item pelo nome; o contador ("Propostas 1", "Avisos 9+") pode vir junto. */
export function linkDoMenu(onde: Locator, nome: string): Locator {
  const escapado = nome.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return onde.getByRole("link", { name: new RegExp(`^${escapado}\\s*(\\d+|9\\+)?$`) });
}

/** Vai a um destino pelo menu: abre o ≡, o grupo (se houver) e toca na folha pelo nome. */
export async function irPeloMenu(page: Page, nome: string, grupo?: string): Promise<void> {
  await abrirMenuUnico(page);
  const onde = grupo ? await abrirGrupo(page, grupo) : painelMenu(page);
  await linkDoMenu(onde, nome).first().click();
}
