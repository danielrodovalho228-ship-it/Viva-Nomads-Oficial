import { expect, type Locator, type Page } from "@playwright/test";

/*
  E1427 — o menu único nas specs (a casca real: components/menu-unico/menu-unico-da-casca.tsx e pecas.tsx).
  Com sessão, fora do /admin, TODA tela tem a faixa curta (sino · nome da tela · foto · ≡), no celular e no computador.
  O ≡ abre o painel pela direita. Desde o E1427 atualizado (mockups de 12/12 sobre os prints do Furnished Finder): o
  cartão do perfil no topo, a lista plana (Pedidos de moradia, Ferramentas do morador, Ferramentas do proprietário,
  Editar anúncio, Meus imóveis, Imóveis favoritos, Buscas salvas, Conta, Anuncie o seu imóvel, Fale com a Viva, Avalie o
  aplicativo, Configurações, Sair) e a versão no fim. A foto leva ao Perfil e NÃO abre o menu. A barra de baixo (celular)
  fica só com os botões de trabalho, sem aba Conta.
  Antes (até ao E1404): o topo de abas no computador (topo-dono/abas-dono…), o avatar que abria a Conta (conta-dono…) e
  o sino com o prefixo do papel (sino-dono, sino-dono-celular…). Tudo isso saiu: as specs usam estas ajudas.
*/

/** A faixa de cima (a mesma em todas as larguras). */
export const faixa = (p: Page): Locator => p.getByTestId("mu-faixa");

/** O sino dos avisos na faixa (o painel dos avisos e a contagem com o mesmo prefixo). */
export const sinoDaFaixa = (p: Page): Locator => faixa(p).getByTestId("sino-faixa");
export const painelDoSino = (p: Page): Locator => faixa(p).getByTestId("sino-faixa-painel");
export const contagemDoSino = (p: Page): Locator => faixa(p).getByTestId("sino-faixa-contagem");

/** A foto da faixa (leva ao Perfil). */
export const fotoDaFaixa = (p: Page): Locator => faixa(p).getByTestId("mu-foto");

/** O painel do menu (fechado: escondido). */
export const painelDoMenu = (p: Page): Locator => p.getByTestId("mu-painel");

/** A barra de baixo do celular (as 5 abas de trabalho do papel). */
export const barraDeBaixo = (p: Page): Locator => p.locator('nav[data-testid="mu-barra"]:visible').first();

/** Toca no ≡ e espera o painel aberto. */
export async function abrirMenu(p: Page): Promise<Locator> {
  await faixa(p).getByTestId("mu-abrir-menu").click();
  const painel = painelDoMenu(p);
  await expect(painel).toBeVisible();
  return painel;
}

/** Abre um grupo do painel (ferramentas-morador, ferramentas-proprietario, avaliador, conta). Um grupo de cada vez. */
export async function abrirGrupo(p: Page, grupo: string): Promise<Locator> {
  const painel = painelDoMenu(p);
  const botao = painel.getByTestId(`mu-grupo-${grupo}`);
  if ((await botao.getAttribute("aria-expanded")) !== "true") await botao.click();
  const filhos = painel.getByTestId(`mu-filhos-${grupo}`);
  await expect(filhos).toBeVisible();
  return filhos;
}

/** Um destino do painel pelo endereço (folha de um grupo ou item direto). */
export const destinoDoMenu = (p: Page, href: string): Locator => painelDoMenu(p).locator(`[data-href="${href}"]`);

/** Abre o menu (e o grupo, se houver) e toca no destino pelo endereço. */
export async function irPeloMenu(p: Page, href: string, grupo?: string): Promise<void> {
  await abrirMenu(p);
  if (grupo) await abrirGrupo(p, grupo);
  await destinoDoMenu(p, href).click();
}

/** Os itens da Conta, dentro do menu (Pagamentos, Notificações, Segurança e verificações, Dados). */
export async function abrirConta(p: Page): Promise<Locator> {
  await abrirMenu(p);
  return abrirGrupo(p, "conta");
}

/** Sai da conta pelo "Sair" do menu. */
export async function sairPeloMenu(p: Page): Promise<void> {
  await abrirMenu(p);
  await painelDoMenu(p).getByTestId("mu-sair").click();
}

/** Todos os endereços do menu aberto: os itens diretos e as folhas de cada grupo (abre um grupo de cada vez). */
export async function enderecosDoMenu(p: Page): Promise<string[]> {
  const painel = await abrirMenu(p);
  const hrefs = new Set<string>(await painel.locator('[data-testid="mu-item"][data-href]').evaluateAll((els) => els.map((e) => e.getAttribute("data-href")!)));
  const grupos = await painel.locator('[data-testid^="mu-grupo-"]').evaluateAll((els) => els.map((e) => e.getAttribute("data-testid")!.slice("mu-grupo-".length)));
  for (const g of grupos) {
    const filhos = await abrirGrupo(p, g);
    for (const h of await filhos.locator('[data-testid="mu-folha"]').evaluateAll((els) => els.map((e) => e.getAttribute("data-href")!))) hrefs.add(h);
  }
  return [...hrefs];
}

/** O papel ativo (a barra de baixo leva data-papel; está no DOM em todas as larguras — no computador, escondida). */
export const barraDoPapel = (p: Page): Locator => p.locator('nav[data-testid="mu-barra"][data-papel]').first();

/** Abre "Configurações" (/dashboard/conta, a página da Conta: no computador, ela abre no Perfil com as seções ao lado). */
export async function abrirConfiguracoes(p: Page): Promise<void> {
  await irPeloMenu(p, "/dashboard/conta");
}

/**
 * Troca o papel ativo pelo menu: ≡ → Configurações → "Como você usa a Viva" → "Usar este". (O menu não tem "Ver como";
 * a troca é a da Conta, a mesma do PAPEL-B. Antes do E1427 atualizado: ≡ → Conta → "Como você usa a Viva".)
 */
export async function trocarPapelPeloMenu(p: Page, papel: "morador" | "proprietario" | "parceiro"): Promise<void> {
  await abrirConfiguracoes(p);
  await p.locator('a[href="/dashboard/conta/papeis"]').filter({ visible: true }).first().click({ timeout: 30_000 });
  await expect(p).toHaveURL(/\/dashboard\/conta\/papeis/, { timeout: 30_000 });
  const usar = p.getByTestId("seus-papeis").filter({ visible: true }).getByTestId(`usar-papel-${papel}`);
  await expect(usar).toBeVisible({ timeout: 30_000 });
  await usar.click();
  await expect(p).toHaveURL(/\/dashboard\/?$/, { timeout: 30_000 });
}
