import { expect, type Locator, type Page } from "@playwright/test";

/*
  E1427 — o menu único nas specs (a casca real: components/menu-unico/menu-unico-da-casca.tsx e pecas.tsx).
  Com sessão, fora do /admin, TODA tela tem a faixa curta (sino · nome da tela · foto · ≡), no celular e no computador.
  O ≡ abre o painel pela direita. Desde o E1487 (v3.1 do coordenador, 14/12): o cartão do perfil no topo (leva ao
  Perfil, o mesmo destino da foto), o Início único, os grupos dos papéis da conta (Minha moradia, Meus imóveis, Contratos
  e dinheiro, Mensagens e Ferramentas, Meu trabalho de avaliador), Conta e Ajuda, Sair por fim, e a versão no fim. Sem
  ?modo= no menu. E1487 variante A (Daniel, 15/12): a troca de modo é o seletor logo abaixo do cartão do perfil, e o menu
  mostra os grupos do modo ativo mais os comuns. Antes (E1427 de 12/12): a lista plana com Ferramentas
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
  const painel = painelDoMenu(p);
  // Já aberto (E1487 variante A: as ajudas que passam pelos modos reabrem-no): nada a fazer.
  if (await painel.isVisible()) return painel;
  await faixa(p).getByTestId("mu-abrir-menu").click();
  await expect(painel).toBeVisible();
  return painel;
}

/**
 * E1487 variante A: o papel de cada grupo (config/menu-por-papel.ts, PAPEL_DOS_GRUPOS). O menu mostra só os grupos do
 * modo ativo mais os comuns; para abrir um grupo de outro papel, a spec troca primeiro o modo pelo seletor.
 */
const PAPEL_DO_GRUPO: Record<string, "morador" | "proprietario" | "parceiro"> = { moradia: "morador", imoveis: "proprietario", dinheiro: "proprietario", avaliador: "parceiro" };

/**
 * Abre um grupo do painel (moradia, imoveis, dinheiro, mensagens-ferramentas, avaliador, conta, ajuda). Um de cada vez.
 * E1487 variante A: o grupo de um papel que não é o do modo ativo não está no menu — se a conta tem o papel (o seletor o
 * oferece), troca o modo pelo seletor e reabre o menu.
 */
export async function abrirGrupo(p: Page, grupo: string): Promise<Locator> {
  let painel = painelDoMenu(p);
  let botao = painel.getByTestId(`mu-grupo-${grupo}`);
  const papel = PAPEL_DO_GRUPO[grupo];
  if (papel && !(await botao.count()) && (await seletorDeModo(p).getByTestId(`mu-seletor-${papel}`).count())) {
    await trocarPapelPeloMenu(p, papel);
    painel = await abrirMenu(p);
    botao = painel.getByTestId(`mu-grupo-${grupo}`);
  }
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

/**
 * Todos os endereços do menu: os itens diretos e as folhas de cada grupo (abre um grupo de cada vez). E1487 variante A:
 * o menu mostra os grupos do modo ativo; esta ajuda passa por TODOS os modos do seletor (os papéis da conta) e junta os
 * endereços, sem repetir os comuns. Volta ao modo de partida e deixa o menu aberto, como antes.
 */
export async function enderecosDoMenu(p: Page): Promise<string[]> {
  const painel = await abrirMenu(p);
  const opcoes = seletorDeModo(p).locator('[role="radio"]');
  const modos = await opcoes.evaluateAll((els) => els.map((e) => ({ papel: e.getAttribute("data-testid")!.slice("mu-seletor-".length), ativo: e.getAttribute("aria-checked") === "true" })));
  const inicial = modos.find((m) => m.ativo)?.papel;
  const hrefs = new Set<string>();
  const doModo = async () => {
    const aberto = await abrirMenu(p);
    for (const h of await aberto.locator('[data-testid="mu-item"][data-href]').evaluateAll((els) => els.map((e) => e.getAttribute("data-href")!))) hrefs.add(h);
    const grupos = await aberto.locator('[data-testid^="mu-grupo-"]').evaluateAll((els) => els.map((e) => e.getAttribute("data-testid")!.slice("mu-grupo-".length)));
    for (const g of grupos) {
      const filhos = await abrirGrupo(p, g);
      for (const h of await filhos.locator('[data-testid="mu-folha"]').evaluateAll((els) => els.map((e) => e.getAttribute("data-href")!))) hrefs.add(h);
    }
  };
  if (!modos.length || !inicial || !(await painel.isVisible())) {
    await doModo();
    return [...hrefs];
  }
  await doModo();
  for (const m of modos.filter((x) => !x.ativo)) {
    await trocarPapelPeloMenu(p, m.papel as "morador" | "proprietario" | "parceiro");
    await doModo();
  }
  if (modos.length > 1) await trocarPapelPeloMenu(p, inicial as "morador" | "proprietario" | "parceiro");
  await abrirMenu(p);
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

/** E1487 variante A: o seletor de modo do menu (logo abaixo do cartão do perfil). */
export const seletorDeModo = (p: Page): Locator => painelDoMenu(p).getByTestId("mu-seletor-modo");

/** E1487: o Início único do topo do menu (antes, as duas "Visão geral" com ?modo=, uma em cada grupo de ferramentas). */
export const INICIO = { href: "/dashboard" } as const;

/**
 * Troca o papel ativo. E1487, emenda variante A (Daniel, 15/12): ≡ → o seletor de modo logo abaixo do cartão do perfil
 * (mu-seletor-<papel>), que grava o papel, fecha o menu e abre o Início do modo sem recarregar. Parceiro sem a opção no
 * seletor (conta sem parceria aprovada): foto da faixa → Perfil → Conta → "Como você usa a Viva" (no computador, pelo
 * endereço: SEQ-1) → "Usar este" (o papel já em uso fica como está).
 * Antes (E1467 → E1495): o interruptor Morador | Proprietário do Início (inicio-modo-<papel>), hoje estacionado.
 */
export async function trocarPapelPeloMenu(p: Page, papel: "morador" | "proprietario" | "parceiro"): Promise<void> {
  const painel = await abrirMenu(p);
  const opcao = seletorDeModo(p).getByTestId(`mu-seletor-${papel}`);
  if (papel !== "parceiro" || (await opcao.count())) {
    await expect(opcao).toBeVisible({ timeout: 30_000 });
    if ((await opcao.getAttribute("aria-checked")) !== "true") {
      await opcao.click();
      await expect(painel).toBeHidden({ timeout: 30_000 });
      await expect(p).toHaveURL(papel === "parceiro" ? /\/dashboard\/parceiro/ : /\/dashboard\/?$/, { timeout: 30_000 });
    } else {
      await painel.getByTestId("mu-fechar").click();
    }
    await expect(barraDoPapel(p)).toHaveAttribute("data-papel", papel, { timeout: 30_000 });
    return;
  }
  await painel.getByTestId("mu-fechar").click();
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
 * Cura do LC-3 (Pista 4, 15/12; diagnóstico 7751216726): a conta de teste `proprietario` é PARTILHADA por todas as specs da
 * prévia (o t40 e o t8 abrem o Início do dono e procuram o `inicio-dono-principal`). Uma spec que troque o modo dela tem de
 * a deixar como a encontrou. Para usar num `afterEach`.
 * Vai pela lista "Como você usa a Viva" da Conta, que lê o papel GRAVADO no perfil, e não pelo seletor do menu: depois de uma
 * tela do dono, o seletor pode já marcar o proprietário (a área da tela manda) com o morador ainda gravado, e então não haveria
 * nada a tocar (1.ª corrida da prévia na 89eee909a, t2513:82). A volta é provada no Início recarregado: só o Início do DONO
 * tem o `inicio-dono-principal`; se não aparecer, a tentativa seguinte grava o morador e depois o proprietário.
 */
export async function reporModoProprietario(p: Page): Promise<void> {
  const usarPapel = async (papel: "morador" | "proprietario") => {
    await p.goto("/dashboard/conta/papeis", { waitUntil: "domcontentloaded" });
    const lista = p.getByTestId("seus-papeis").filter({ visible: true });
    const usar = lista.getByTestId(`usar-papel-${papel}`);
    await expect(usar.or(lista.getByTestId(`papel-em-uso-${papel}`))).toBeVisible({ timeout: 15_000 });
    if (!(await usar.count())) return false;
    await usar.click();
    await expect(p).toHaveURL(/\/dashboard\/?$/, { timeout: 15_000 });
    return true;
  };
  let tentativa = 0;
  await expect(async () => {
    // O "Em uso" da Conta é o do cliente: se na tentativa anterior ele já marcava o proprietário sem o Início do dono, grava
    // o morador e depois o proprietário — as duas trocas passam pelo servidor (usarPapel).
    if (tentativa++ > 0) await usarPapel("morador");
    await usarPapel("proprietario");
    await p.goto(INICIO.href, { waitUntil: "domcontentloaded" });
    await expect(p.getByTestId("inicio-dono-principal"), "a conta proprietario volta ao modo proprietário").toBeVisible({ timeout: 15_000 });
  }).toPass({ timeout: 120_000 });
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
