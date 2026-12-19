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

/**
 * O estado da ligação aberta (§67, decisão do coordenador sobre a mordida do #4893):
 * - "livre": nada a perguntar — a página decide o modo como antes (E497) ou é do modo em uso;
 * - "confirmar": a ligação pede o OUTRO modo, numa conta com os dois papéis — a casca mostra a confirmação;
 * - "aguardar": a ligação pede o modo de dono e ainda não se sabe se a conta anunciou (os contadores da casca não
 *   chegaram — o servidor passou o LIMITE_CASCA_MS ou a leitura da rota ainda corre). O modo NUNCA se decide a partir de
 *   dados por carregar: fica o modo guardado, nada se grava, e a casca espera pela leitura.
 * `temImovel` = null enquanto os contadores não foram lidos ("não li" não é "não tem", E1093).
 */
export type EstadoDaLigacao = { tipo: "livre" } | { tipo: "confirmar"; alvo: ModoDaLigacao } | { tipo: "aguardar"; alvo: ModoDaLigacao };

export function estadoDaLigacao(c: { area: ModoDaLigacao | null; escolhido: ModoDaLigacao; temImovel: boolean | null }): EstadoDaLigacao {
  if (!c.area || c.area === c.escolhido) return { tipo: "livre" };
  if (c.area === "owner") {
    if (c.temImovel === null) return { tipo: "aguardar", alvo: c.area };
    if (!c.temImovel) return { tipo: "livre" };
  }
  return { tipo: "confirmar", alvo: c.area };
}

/** O modo que a ligação pede e ainda não foi confirmado, ou null (nada a perguntar, ou ainda aguardando a leitura). */
export function ligacaoPorConfirmar(c: { area: ModoDaLigacao | null; escolhido: ModoDaLigacao; temImovel: boolean | null }): ModoDaLigacao | null {
  const e = estadoDaLigacao(c);
  return e.tipo === "confirmar" ? e.alvo : null;
}

/** O modo pendente (por confirmar ou aguardando a leitura), ou null. Enquanto houver um, o modo fica o escolhido. */
export function ligacaoPendente(e: EstadoDaLigacao): ModoDaLigacao | null {
  return e.tipo === "livre" ? null : e.alvo;
}

/** O modo efetivo: a área da URL só decide com a ligação "livre"; pendente, fica o modo escolhido (guardado). */
export function modoComLigacao(daArea: ModoDaLigacao | null, escolhido: ModoDaLigacao, e: EstadoDaLigacao): ModoDaLigacao {
  return ligacaoPendente(e) ? escolhido : daArea ?? escolhido;
}

/**
 * "Tem imóvel" de uma leitura dos contadores, ou null se ela não o leu: sem leitura, ou com o campo em `naoLidos` (E1093 —
 * a consulta falhou e o false é só o vazio).
 */
export function temImovelDaLeitura(c: { temImovel: boolean; naoLidos?: readonly string[] } | null | undefined): boolean | null {
  if (!c || (c.naoLidos ?? []).includes("temImovel")) return null;
  return c.temImovel;
}

/**
 * O estado da ligação no painel, pelo caminho do useViewMode: "tem imóvel" do servidor (se o leu) ou, se ele atrasou,
 * o que a casca leu pela rota (store useLeituraDaCasca). Quando a casca escreve a leitura, "aguardar" passa a
 * "confirmar" (dois papéis) ou a "livre" (um papel só, regra 4) — nunca fica na espera com a leitura feita.
 */
export function ligacaoDoPainel(c: {
  area: ModoDaLigacao | null;
  escolhido: ModoDaLigacao;
  servidor: { temImovel: boolean; naoLidos?: readonly string[] } | null | undefined;
  casca: boolean | null;
}): EstadoDaLigacao {
  return estadoDaLigacao({ area: c.area, escolhido: c.escolhido, temImovel: temImovelDaLeitura(c.servidor) ?? c.casca });
}

/** O texto do lugar da página enquanto a casca espera pela leitura dos contadores. */
export const TEXTO_A_AGUARDAR = "Abrindo a página…";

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
 * O caminho que decide o papel da barra, do topo e do menu da conta. Com uma ligação pendente (por confirmar ou aguardando
 * da leitura dos contadores), a área da URL NÃO conta
 * (o papel fica o escolhido até a pessoa tocar em "Mudar"): usa-se o Início, que não tem área. Sem nada a confirmar, a URL.
 */
export function caminhoDoPapel(pathname: string, pendente: ModoDaLigacao | null): string {
  return pendente ? DESTINO_AO_FICAR : pathname;
}
