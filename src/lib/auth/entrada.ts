/*
  Prompt 49 — entrada única, intenção e momento de valor. PURO e testável.

  - Conta só no momento de valor: quem chega à entrada vindo de uma ação (enviar pedido, mensagem, alerta,
    anunciar, orçamento, denunciar) vê o porquê; a chave vem na URL (?motivo=…) e o texto é fixo daqui (nunca
    texto livre da URL). Depois do código, volta para a ação (?redirect=).
  - Intenção (profiles.intencao: morar | anunciar | servicos) é CAMADA, não papel: define o painel inicial e o
    checklist; nunca mexe em role nem em permissão.
*/

import { DESTINO_PEDIR_AJUDA, pediuAjudaNaUrl } from "../anuncio/pedir-ajuda.ts";

export const MOTIVOS_ENTRADA = {
  pedido: "Para enviar seu pedido, entre com seu e-mail.",
  visita: "Para agendar a visita, entre com seu e-mail.",
  candidatura: "Para enviar sua candidatura, entre com seu e-mail.",
  mensagem: "Para mandar mensagem, entre com seu e-mail.",
  alerta: "Para receber o alerta por e-mail, entre com seu e-mail.",
  anunciar: "Para anunciar seu imóvel, entre com seu e-mail.",
  orcamento: "Para pedir o orçamento, entre com seu e-mail.",
  denunciar: "Para denunciar o anúncio, entre com seu e-mail.",
  favorito: "Para guardar seus favoritos em qualquer aparelho, entre com seu e-mail.",
  busca: "Para salvar a busca em qualquer aparelho, entre com seu e-mail.",
} as const;
export type MotivoEntrada = keyof typeof MOTIVOS_ENTRADA;

export function motivoDaEntrada(chave: string | null | undefined): string | null {
  return chave && Object.hasOwn(MOTIVOS_ENTRADA, chave) ? MOTIVOS_ENTRADA[chave as MotivoEntrada] : null;
}

/*
  E1311 (A4/P1, ORDEM-DUET-1786) — quem chega à entrada por um botão que leva a uma rota protegida ("Pedir
  credenciamento", "Pedir ajuda para publicar") não traz ?motivo=: o proxy manda só ?redirect=. A tela lê o destino e
  diz o que vem a seguir. Textos: PROPOSTA DE TEXTO (ao coordenador antes do merge). O ?motivo= explícito manda.
*/
export const MOTIVOS_PELO_DESTINO = {
  credenciamento: "Para pedir o credenciamento de avaliador, entre na sua conta. Depois, você vai direto ao pedido de credenciamento.",
  ajudaParaPublicar: "Para pedir ajuda para publicar, entre na sua conta. Depois, você vai direto ao formulário “Publicamos para você”.",
} as const;

function motivoPeloDestino(destino: string | null | undefined): string | null {
  if (!destino || !destino.startsWith("/") || destino.startsWith("//")) return null;
  let u: URL;
  try {
    u = new URL(destino, "https://viva.invalid");
  } catch {
    return null;
  }
  if (u.origin !== "https://viva.invalid") return null;
  if (u.pathname === "/dashboard/parceiro/avaliacao" || u.pathname.startsWith("/dashboard/parceiro/avaliacao/")) return MOTIVOS_PELO_DESTINO.credenciamento;
  const ajuda = new URL(DESTINO_PEDIR_AJUDA, "https://viva.invalid");
  if (u.pathname === ajuda.pathname && pediuAjudaNaUrl(u.searchParams.get("ajuda"))) return MOTIVOS_PELO_DESTINO.ajudaParaPublicar;
  return null;
}

/**
 * O porquê da entrada: o ?motivo= explícito; sem ele, o que o destino do botão diz.
 * E1295: o proxy põe ?motivo=anunciar em toda a rota do cadastro novo; quando o destino diz mais (a ajuda para
 * publicar), o destino ganha a esse "anunciar" genérico. Os outros motivos explícitos continuam a mandar.
 */
export function motivoDaEntradaComDestino(chave: string | null | undefined, destino: string | null | undefined): string | null {
  const peloDestino = motivoPeloDestino(destino);
  if (chave === "anunciar" && peloDestino) return peloDestino;
  return motivoDaEntrada(chave) ?? peloDestino;
}

/** Link para a entrada a partir de um momento de valor: diz o porquê e volta para a ação depois do código. */
export function urlEntrada(motivo: MotivoEntrada, voltarPara: string): string {
  return `/auth?motivo=${motivo}&redirect=${encodeURIComponent(voltarPara)}`;
}

/** Conta nova passa pela tela de intenção antes do destino; conta existente vai direto. */
export function destinoDepoisDaEntrada(destino: string, novo: boolean): string {
  return novo ? `/auth/intencao?redirect=${encodeURIComponent(destino)}` : destino;
}

/**
 * 49-C1 — link antigo de "confirmar cadastro" (ou de entrada) que ainda está na caixa de alguém: continua valendo,
 * mas cai no MESMO destino da entrada por código — passa pela tela de intenção (que segue direto para quem já
 * respondeu). Redefinir senha e trocar e-mail não mudam.
 */
export function destinoDoLink(tipo: string | null, destino: string): string {
  return tipo === "signup" || tipo === "magiclink" || tipo === "email" ? destinoDepoisDaEntrada(destino, true) : destino;
}

export const INTENCOES = ["morar", "anunciar", "servicos"] as const;
export type Intencao = (typeof INTENCOES)[number];

export const ROTULO_INTENCAO: Record<Intencao, string> = {
  morar: "Quero morar",
  anunciar: "Tenho imóvel",
  servicos: "Presto serviços",
};

/**
 * E268-B — quem começa um anúncio declarou a intenção de anunciar. Devolve a intenção nova (com "anunciar") quando ela
 * ainda não está lá, ou null quando não há nada a gravar. `atual` null = a conta nunca respondeu à tela de intenção.
 */
export function intencaoAoAnunciar(atual: readonly Intencao[] | null): Intencao[] | null {
  if (atual?.includes("anunciar")) return null;
  return normalizarIntencoes([...(atual ?? []), "anunciar"]);
}

/** Só as 3 chaves, sem repetir, na ordem da lista. Lixo some. */
export function normalizarIntencoes(bruto: unknown): Intencao[] {
  const lista = Array.isArray(bruto) ? bruto : [];
  return INTENCOES.filter((i) => lista.includes(i));
}

/**
 * Painel inicial pela intenção (sem mexer em papel): um destino explícito (a ação que pediu a conta) sempre vence;
 * "Tenho imóvel" abre o painel no modo proprietário, "Quero morar" no modo morador, "Presto serviços" sozinho leva a
 * "Seja parceiro". Nenhuma escolha ("Agora não") → painel padrão.
 */
export function painelInicial(intencoes: Intencao[], destino: string): { destino: string; modo: "owner" | "tenant" | null } {
  const modo = intencoes.includes("anunciar") ? "owner" : intencoes.includes("morar") ? "tenant" : null;
  if (destino && destino !== "/dashboard") return { destino, modo };
  if (intencoes.length === 1 && intencoes[0] === "servicos") return { destino: "/parceiros#h-form", modo };
  return { destino: "/dashboard", modo };
}
