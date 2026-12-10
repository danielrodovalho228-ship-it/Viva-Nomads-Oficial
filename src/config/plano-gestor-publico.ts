/**
 * E1375 (ORDEM-DUET-2200/2202/2205): o plano gestor ESTACIONADO atrás de uma flag — não cancelado. Esta chave governa o
 * formulário das carteiras na página de preços, o endereço /plano-gestor e a rota do formulário (/api/plano-gestor).
 * config/planos.ts e a lógica interna ficam como estão: nada se apaga.
 *
 * Ligar (numa prévia): NEXT_PUBLIC_PLANO_GESTOR_PUBLICO=1 no ambiente. Sem a variável, fica DESLIGADA (o padrão de
 * NEXT_PUBLIC_PRECOS_VISIVEL, config/precos-visivel.ts). Puro: o next.config também lê daqui.
 */
import { CARTEIRAS_MINIMO_IMOVEIS } from "./planos.ts";

export function chavePlanoGestor(valor: string | undefined): boolean {
  return valor === "1";
}

/** Lida a cada chamada (a rota e a página leem o ambiente de agora). */
export function planoGestorPublico(): boolean {
  return chavePlanoGestor(process.env.NEXT_PUBLIC_PLANO_GESTOR_PUBLICO);
}

/**
 * Para onde vai o endereço do plano gestor (/plano-gestor). Nunca 404 e nunca a home: desligada, a página do proprietário;
 * ligada, a seção das carteiras na página de preços — se ela estiver visível (E563); senão, também a página do proprietário.
 */
export function destinoPlanoGestor(p: { gestor: boolean; precos: boolean }): string {
  return p.gestor && p.precos ? "/precos#carteiras" : "/para-proprietarios";
}

/** O canal geral de contacto (Fale com a Viva). */
export const HREF_FALE_COM_A_VIVA_GERAL = "/ajuda/fale-com-a-viva";

/**
 * Sensor de procura (ORDEM-DUET-2202): o pedido de contacto de quem tem carteira grande vai pelo canal geral, como um chamado da
 * categoria "carteira". A contagem é a dos chamados dessa categoria; o que fica registado é só o contacto (o da conta, ou nome,
 * e-mail e telefone do visitante) e a mensagem pronta abaixo.
 */
export const CATEGORIA_CARTEIRA = "carteira";

/** O link da linha das carteiras (o texto da linha é da Code 1). */
export const HREF_FALE_CARTEIRAS = `${HREF_FALE_COM_A_VIVA_GERAL}?categoria=${CATEGORIA_CARTEIRA}`;

/** A mensagem que o chamado das carteiras já traz (a pessoa só confere o contacto e envia). */
export const MENSAGEM_CARTEIRA = `Tenho uma carteira de ${CARTEIRAS_MINIMO_IMOVEIS} imóveis ou mais (ou uma administradora) e quero falar com a Viva.`;

/** A categoria que o link pede (?categoria=…): só as categorias que chegam por link; qualquer outro valor é ignorado. */
export function categoriaDaUrl(valor: string | null | undefined): typeof CATEGORIA_CARTEIRA | null {
  return valor === CATEGORIA_CARTEIRA ? CATEGORIA_CARTEIRA : null;
}
