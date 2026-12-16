import { expect, type Locator, type Page } from "@playwright/test";

/*
  E1427 — o menu único nas specs (a casca real: components/menu-unico/menu-unico-da-casca.tsx e pecas.tsx).
  Com sessão, fora do /admin, TODA tela tem a faixa curta (sino · nome da tela · foto · ≡), no celular e no computador.
  O ≡ abre o painel pela direita. Desde o E1487 (v3.1 do coordenador, 14/12): o cartão do perfil no topo (leva ao
  Perfil, o mesmo destino da foto), o Início único, os grupos dos papéis da conta (Minha moradia, Meus imóveis, Contratos
  e dinheiro, Mensagens e Ferramentas, Meu trabalho de avaliador), Conta e Ajuda, Sair por fim, e a versão no fim. Sem
  ?modo= no menu: a troca de modo é o interruptor do Início (E1467). Antes (E1427 de 12/12): a lista plana com Ferramentas
  do morador e do proprietário, cada uma com a sua "Visão geral" (/dashboard?modo=…). A foto leva ao Perfil e NÃO abre o menu. A barra de baixo (celular)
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

/** Abre um grupo do painel (moradia, imoveis, dinheiro, mensagens-ferramentas, avaliador, conta, ajuda). Um de cada vez. */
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

/** Os itens da Conta, dentro do menu (Pagamentos, Notificações, Segurança e verificações, Dados: o nome da página que cada uma abre). */
export async function abrirConta(p: Page): Promise<Locator> {
  await abrirMenu(p);
  return abrirGrupo(p, "conta");
}

/** Sai da conta pelo "Sair" do menu: a confirmação (tela 18, E1427 produção) e o botão "Sair" dela. */
export async function sairPeloMenu(p: Page): Promise<void> {
  await abrirMenu(p);
  await painelDoMenu(p).getByTestId("mu-sair").click();
  await expect(p).toHaveURL(/\/dashboard\/sair/, { timeout: 30_000 });
  await p.getByTestId("sair-confirmar").click();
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

/** Abre "Configurações" pelo menu: a tela 17 do mapa (E1427 produção), /dashboard/configuracoes — E1487: dentro da Conta. */
export async function abrirConfiguracoes(p: Page): Promise<void> {
  await irPeloMenu(p, "/dashboard/configuracoes", "conta");
  await expect(p.getByTestId("tela-configuracoes")).toBeVisible({ timeout: 30_000 });
}

/** Abre a Conta (Minha conta): a foto da faixa leva ao Perfil; no celular, "‹ Conta" abre a lista das seções. */
export async function abrirMinhaConta(p: Page): Promise<void> {
  await fotoDaFaixa(p).click();
  await expect(p).toHaveURL(/\/dashboard\/conta\/perfil/, { timeout: 30_000 });
  // No celular, o "‹" volta pelo histórico quando se veio de dentro do site (E69): a lista das seções abre pelo destino
  // padrão dele (o mesmo endereço do link sem JavaScript).
  const voltar = p.getByTestId("conta-voltar").filter({ visible: true });
  if (await voltar.count()) {
    await p.goto((await voltar.first().getAttribute("href"))!, { waitUntil: "domcontentloaded" });
    await expect(p).toHaveURL(/\/dashboard\/conta\/?$/, { timeout: 30_000 });
  }
}

/**
 * E1495 (Gerente, 14/12 — menu único SEM troca de modo): o papel em uso vê-se no Início que abre (o do morador ou o do
 * dono); as abas de trabalho são as da conta e já não o dizem.
 */
export async function esperarInicioDoPapel(p: Page, papel: "morador" | "proprietario"): Promise<void> {
  await expect(p).toHaveURL(/\/dashboard\/?$/, { timeout: 30_000 });
  await expect(p.getByTestId(papel === "morador" ? "inicio-so-morador" : "inicio-dono")).toBeVisible({ timeout: 30_000 });
}

/** E1487: o Início único do topo do menu (antes, as duas "Visão geral" com ?modo=, uma em cada grupo de ferramentas). */
export const INICIO = { href: "/dashboard" } as const;

/**
 * Troca o papel ativo: foto da faixa → Perfil → Conta → "Como você usa a Viva" (no computador, pelo endereço: SEQ-1) → "Usar este" (o papel já em uso fica
 * como está). E1495 (Gerente, 14/12 — menu único SEM troca de modo): o interruptor Morador | Proprietário do Início
 * (E1467) saiu, e os três papéis trocam-se no mesmo lugar da Conta. O papel decide o Início que abre; as abas de trabalho
 * são as da conta e não mudam com ele. (O menu não tem "Ver como" nem ?modo=.)
 */
export async function trocarPapelPeloMenu(p: Page, papel: "morador" | "proprietario" | "parceiro"): Promise<void> {
  await abrirMinhaConta(p);
  // Cura da casca da Conta (SEQ-1): no computador a porta era o item do menu lateral da Conta, que saiu; o menu único
  // (v3.1) não tem "Como você usa a Viva". Até a decisão da porta (Dúvidas do PR da cura), no computador vai-se pelo
  // endereço; no celular, a linha da lista da Conta, como antes.
  if ((p.viewportSize()?.width ?? 1280) >= 1024) await p.goto("/dashboard/conta/papeis", { waitUntil: "domcontentloaded" });
  else await p.locator('a[href="/dashboard/conta/papeis"]').filter({ visible: true }).first().click({ timeout: 30_000 });
  await expect(p).toHaveURL(/\/dashboard\/conta\/papeis/, { timeout: 30_000 });
  const lista = p.getByTestId("seus-papeis").filter({ visible: true });
  const usar = lista.getByTestId(`usar-papel-${papel}`);
  await expect(usar.or(lista.getByTestId(`papel-em-uso-${papel}`))).toBeVisible({ timeout: 30_000 });
  if (!(await usar.count())) {
    await p.goto(INICIO.href, { waitUntil: "domcontentloaded" });
    return;
  }
  await usar.click();
  await expect(p).toHaveURL(/\/dashboard\/?$/, { timeout: 30_000 });
}

/**
 * Cura da casca da Conta (SEQ-1 a SEQ-11): a Conta não tem menu lateral em largura nenhuma; a casca diz a secção da tela
 * (data-secao). Substitui, nas specs da Conta, a leitura do item ativo do menu lateral (que saía desta mesma secção).
 */
export async function cobrarCascaSemLateral(p: Page, secao: string): Promise<void> {
  await expect(p.locator("[data-conta-casca]")).toHaveAttribute("data-secao", secao, { timeout: 30_000 });
  await expect(p.getByTestId("conta-menu-lateral")).toHaveCount(0);
}

/**
 * Cura da casca da Conta (SEQ, ponto 3): abre o menu único e devolve o que ele marca como a tela atual
 * (aria-current="page"): o data-href da linha ou da folha, "perfil" para o cartão do topo, ou null. Exige um só marcado.
 * Fecha o painel no fim.
 */
export async function itemAtualNoMenu(p: Page): Promise<string | null> {
  const painel = await abrirMenu(p);
  const marcados = painel.locator('[aria-current="page"]');
  const n = await marcados.count();
  expect(n, "no máximo um item atual no menu aberto").toBeLessThanOrEqual(1);
  const atual = n ? ((await marcados.first().getAttribute("data-testid")) === "mu-cartao-perfil" ? "perfil" : await marcados.first().getAttribute("data-href")) : null;
  await p.keyboard.press("Escape");
  await expect(painel).toBeHidden();
  return atual;
}
