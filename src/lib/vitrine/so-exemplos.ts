/*
  E1350 (classe B, família I2; achados Z-026/Z-027) — "publicados" onde só há exemplos. PURO (node --test).

  UMA condição, a do E1294: não há nenhum imóvel REAL publicado (haImovelReal sobre a lista pública de listProperties(),
  com isExemplo — a mesma função dos cartões). Nenhum texto lê a sua própria condição: as páginas recebem `soExemplos`
  daqui (lerVitrineSoDeExemplos, em src/lib/data/vitrine.ts) e os textos saem destas funções. Enquanto só houver
  exemplos, cada ocorrência diz "anúncios de exemplo" e cada contagem leva "de exemplo"; com o primeiro imóvel real,
  tudo volta sozinho, sem tocar no código. A pergunta M1 do FAQ (Code 1) lê a mesma condição.

  Os textos do estado "só exemplos" são PROPOSTA DE TEXTO (E1350).
*/
import { haImovelReal } from "../busca/exemplos-e-pedido.ts";
import { isExemplo } from "../demo-listing.ts";

/** A condição única: a vitrine pública só tem anúncios de exemplo (nenhum imóvel real publicado). */
export function vitrineSoDeExemplos(lista: { id: string }[]): boolean {
  return !haImovelReal(lista, (p) => isExemplo(p.id));
}

/** "1 imóvel" / "3 imóveis"; enquanto só há exemplos, "3 imóveis de exemplo". */
export function contagemDeImoveis(n: number, soExemplos: boolean): string {
  return `${n} ${n === 1 ? "imóvel" : "imóveis"}${soExemplos ? " de exemplo" : ""}`;
}

/** "1 anúncio" / "4 anúncios"; enquanto só há exemplos, "4 anúncios de exemplo". */
export function contagemDeAnuncios(n: number, soExemplos: boolean): string {
  return `${n} ${n === 1 ? "anúncio" : "anúncios"}${soExemplos ? " de exemplo" : ""}`;
}

/** /cidades/[cidade] sem imóvel na cidade. */
export function textoCidadeSemImoveis(cidade: string, soExemplos: boolean): string {
  return soExemplos
    ? `Ainda não há anúncios em ${cidade}. Por enquanto, a Viva só mostra anúncios de exemplo. É proprietário aqui?`
    : `Ainda não há imóveis publicados em ${cidade}. É proprietário aqui?`;
}

/** /cidades/[cidade]: a linha sob o título da tabela de preços por bairro. */
export function textoMediaDosBairros(soExemplos: boolean): string {
  return soExemplos
    ? "Média dos anúncios de exemplo, por bairro e número de quartos."
    : "Média dos anúncios publicados na Viva, por bairro e número de quartos.";
}

/** /cidades/[cidade]/[polo] e /imoveis-perto-de/[slug] sem imóvel perto do lugar (`perto` = "perto de X"). */
export function textoSemImoveisPerto(perto: string, soExemplos: boolean): string {
  return soExemplos
    ? `Ainda não há anúncios ${perto}. Por enquanto, a Viva só mostra anúncios de exemplo.`
    : `Ainda não há imóveis publicados ${perto}.`;
}

/** Página do bairro sem imóvel mobiliado. */
export function textoBairroSemImoveis(bairro: string, soExemplos: boolean): string {
  return soExemplos
    ? `Ainda não há anúncios no ${bairro}. Por enquanto, a Viva só mostra anúncios de exemplo.`
    : `Ainda não há imóveis mobiliados publicados no ${bairro}`;
}
