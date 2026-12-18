/*
  §44 regra 2 (fecho do menu, frente (a), PR 2): a tela de CONFIRMAÇÃO da ligação. PURO (node --test).

  Quem abre uma ligação da Viva (e-mail, notificação, favorito, endereço colado) que nomeia uma página do OUTRO modo
  não muda de modo sozinho nem em silêncio: a casca mostra primeiro esta tela, com as duas saídas — mudar para o modo da
  ligação (e abrir a página) ou ficar no modo em uso (e voltar ao Início). Antes (E497), a página decidia o modo pela URL
  e a troca acontecia sem pergunta.

  Só pergunta a conta que TEM os dois papéis: a página de dono só pede confirmação a quem já anunciou (regra 4: a conta
  de um papel só não tem modos para trocar, e a página abre como antes). Toda conta mora, por isso a página do morador
  pergunta sempre a quem está como proprietário.
*/
export type ModoDaLigacao = "owner" | "tenant";

export const ROTULO_DO_MODO: Record<ModoDaLigacao, string> = { owner: "Proprietário", tenant: "Morador" };

/** O modo que a ligação pede e ainda não foi confirmado, ou null (nada a perguntar). */
export function ligacaoPorConfirmar(c: { area: ModoDaLigacao | null; escolhido: ModoDaLigacao; temImovel: boolean }): ModoDaLigacao | null {
  if (!c.area || c.area === c.escolhido) return null;
  if (c.area === "owner" && !c.temImovel) return null;
  return c.area;
}

/** Os textos da tela (sem formas proibidas pelo verificador de português). */
export function textosDaConfirmacao(alvo: ModoDaLigacao, atual: ModoDaLigacao) {
  return {
    titulo: `Esta ligação é do modo ${ROTULO_DO_MODO[alvo]}`,
    texto: `Você está como ${ROTULO_DO_MODO[atual]}. Para abrir esta página, a Viva muda para o modo ${ROTULO_DO_MODO[alvo]}. Pode voltar quando quiser no seletor do menu.`,
    mudar: `Mudar para ${ROTULO_DO_MODO[alvo]}`,
    ficar: `Ficar como ${ROTULO_DO_MODO[atual]}`,
  };
}

/** "Ficar" volta ao Início do modo em uso. */
export const DESTINO_AO_FICAR = "/dashboard";

/**
 * O caminho que decide o papel da barra, do topo e do menu da conta. Com uma ligação por confirmar, a área da URL NÃO conta
 * (o papel fica o escolhido até a pessoa tocar em "Mudar"): usa-se o Início, que não tem área. Sem nada a confirmar, a URL.
 */
export function caminhoDoPapel(pathname: string, porConfirmar: ModoDaLigacao | null): string {
  return porConfirmar ? DESTINO_AO_FICAR : pathname;
}
