/*
  E695 — a mensagem da busca sem resultado. Módulo puro (node --test).
  "A Viva ainda não chegou em X" é afirmação sobre o LUGAR e só vale quando o lugar tem ZERO imóveis. Se há imóveis que a
  data ou os filtros excluíram, a mensagem fala de data/filtro e, quando conhecida, da próxima disponibilidade.
*/
export type ImovelDoLocal = { availableFrom?: string | null };

export type SituacaoBuscaVazia =
  | { tipo: "cidade_sem_imoveis" }
  | { tipo: "sem_disponibilidade"; quantos: number; proxima: string | null; titulo: string; detalhe: string };

const dia = (iso: string) => /^(\d{4}-\d{2}-\d{2})/.exec(iso)?.[1] ?? null;
const dataBr = (iso: string) => iso.split("-").reverse().join("/");

/** A menor data de disponibilidade que ainda não passou (hoje conta); null se nenhuma é conhecida. */
export function proximaDisponibilidade(imoveis: readonly ImovelDoLocal[], hoje: string): string | null {
  let melhor: string | null = null;
  for (const im of imoveis) {
    const d = im.availableFrom ? dia(im.availableFrom) : null;
    if (!d || d < hoje) continue;
    if (!melhor || d < melhor) melhor = d;
  }
  return melhor;
}

/**
 * `imoveisNoLocal`: o que a lista mostraria SEM a data e os filtros da folha (só o lugar digitado).
 * E1411 (Pista 3, ordem 2358): a mensagem só diz o que é verdade sobre a busca — fala da data só quando há data de
 * entrada (`temData`), e de filtros só quando há filtros ligados (`temFiltros`). Antes culpava "essa data" mesmo sem data
 * escolhida. `local` chega já com o nome oficial (M8).
 */
export function situacaoBuscaVazia(e: { local: string; imoveisNoLocal: readonly ImovelDoLocal[]; hoje: string; temData: boolean; temFiltros: boolean }): SituacaoBuscaVazia {
  const n = e.imoveisNoLocal.length;
  if (n === 0) return { tipo: "cidade_sem_imoveis" };
  const local = e.local.trim();
  // A próxima disponibilidade só ajuda quando a data é a causa (há data escolhida).
  const proxima = e.temData ? proximaDisponibilidade(e.imoveisNoLocal, e.hoje) : null;
  const quantos = `${n} ${n === 1 ? "imóvel" : "imóveis"}`;
  const motivo = e.temData && e.temFiltros ? "para essa data e esses filtros" : e.temData ? "para essa data" : e.temFiltros ? "com esses filtros" : "para essa busca";
  const acao = e.temData && e.temFiltros ? "Mude a data de entrada ou tire algum filtro para ver." : e.temData ? "Mude a data de entrada para ver." : e.temFiltros ? "Tire algum filtro para ver." : "Mude a busca para ver.";
  return {
    tipo: "sem_disponibilidade",
    quantos: n,
    proxima,
    titulo: `Há ${quantos}${local ? ` em ${local}` : ""}, mas nenhum ${motivo}.`,
    detalhe: proxima ? `O mais próximo fica disponível a partir de ${dataBr(proxima)}. ${acao}` : acao,
  };
}
