/*
  Busca × anúncios de exemplo × porta do pedido de moradia (Prompt 30, item 6). PURO (node --test).
   • com pelo menos um imóvel real no resultado, os exemplos somem; sem nenhum real, aparecem (marcados "exemplo"
     pelo próprio cartão) — nunca na frente de um real;
   • menos de 3 imóveis REAIS → o cartão "Não achou?" leva ao pedido já preenchido.
*/
export const MIN_REAIS_SEM_CARTAO = 3;
// E1417 (Sugestão A, texto do coordenador): o cartão do pedido diz exatamente isto, título e frase.
export const TITULO_CARTAO_PEDIDO = "Não achou o que procurava?";
export const TEXTO_CARTAO_PEDIDO = "Publique seu pedido e avisamos os proprietários com imóveis compatíveis.";
export const TEXTO_PUBLICAR_PEDIDO = "Publicar pedido";
export const TEXTO_PUBLICAR_PEDIDO_MORADIA = "Publicar pedido de moradia";

/** `?exemplos=1`: mantém os exemplos na lista mesmo com imóvel real (só para o laboratório e o QA). */
export function exemplosForcadosNaUrl(search: string): boolean {
  return new URLSearchParams(search).get("exemplos") === "1";
}

export function semExemplosQuandoHaReal<T>(lista: T[], ehExemplo: (x: T) => boolean, forcarExemplos = false): T[] {
  if (forcarExemplos) return lista;
  const reais = lista.filter((x) => !ehExemplo(x));
  return reais.length > 0 ? reais : lista;
}

export function mostrarCartaoPedido(lista: { id: string }[], ehExemplo: (x: { id: string }) => boolean): boolean {
  return lista.filter((x) => !ehExemplo(x)).length < MIN_REAIS_SEM_CARTAO;
}

/**
 * E131: a base da busca, UMA para a lista e para todas as contagens (pílulas, facetas e "Mostrar N"). A regra acima
 * (com imóvel real, os exemplos saem) é decidida uma vez, sobre a busca sem os filtros da folha — e não de novo em
 * cada subconjunto. Antes, cada contagem reaplicava a regra no próprio recorte: sem nenhum real naquele recorte, os
 * exemplos voltavam, e a pílula dizia "14" com a lista mostrando "1".
 */
export function baseDaBusca<T>(base: T[], ehExemplo: (x: T) => boolean, forcarExemplos = false): T[] {
  return semExemplosQuandoHaReal(base, ehExemplo, forcarExemplos);
}

/** Quantos a lista mostraria com este filtro: sempre um recorte da base da busca (nunca maior que ela). */
export function contarNaBase<T>(baseVisivel: T[], passa: (x: T) => boolean): number {
  return baseVisivel.filter(passa).length;
}

/**
 * E723 (Phoenix/RELATORIO-002, A2): "Ver imóveis reais" no anúncio de exemplo abre a /buscar, e enquanto não há imóvel real
 * ela mostra os MESMOS exemplos. A lista passa a dizer isso no topo (nunca finge que são imóveis reais).
 */
// E1417 (Sugestão A): a nota é de uma linha, sem a caixa verde, por cima do primeiro cartão; some com o primeiro real.
export const TEXTO_VITRINE_SO_EXEMPLOS = "Anúncios de exemplo, para você ver como a Viva funciona.";
export function soHaExemplos(lista: { id: string }[], ehExemplo: (x: { id: string }) => boolean): boolean {
  return lista.length > 0 && lista.every((x) => ehExemplo(x));
}

/**
 * E1294 (exemplos honestos): há pelo menos um imóvel REAL publicado? Lê a mesma lista que a home e a página do anúncio
 * já têm (listProperties() sem incluirTeste: um anúncio de QA nunca conta como real). Sem nenhum real, a home avisa que
 * as contagens dos atalhos são dos exemplos, e a página do exemplo não oferece "Ver imóveis reais" (não há para onde ir).
 * Vira sozinha com o primeiro imóvel real.
 */
export function haImovelReal<T>(lista: T[], ehExemplo: (x: T) => boolean): boolean {
  return lista.some((x) => !ehExemplo(x));
}
/** E1294: a linha sob o título dos atalhos enquanto não há imóvel real (texto do coordenador). */
export const TEXTO_ATALHOS_SO_EXEMPLOS = "Contagens dos anúncios de exemplo";
