/*
  E1450 — a guarda do coordenador para os avisos de um anúncio aos moradores: NUNCA avisar o mesmo morador sobre o mesmo
  anúncio duas vezes dentro de 30 dias. Vale para os DOIS canais (pedido compatível e busca salva) e para as três portas
  que avisam (criar publicado, publicar o rascunho e reactivar o pausado). Regra pura; a leitura da fila está em
  aviso-do-anuncio-servidor.ts.
*/
import type { EventoNaFila } from "./proativos";

/** Janela da guarda: avisado há 30 dias ou menos, não se avisa de novo. */
export const DIAS_SEM_REPETIR_AVISO = 30;

/** Os avisos de um anúncio ao morador, nos dois canais (a linha da fila tem o anúncio em ref_id). */
export const EVENTOS_DO_ANUNCIO = ["pedido_imovel_novo", "saved_search_match"] as const satisfies readonly EventoNaFila[];
export type EventoDoAnuncio = (typeof EVENTOS_DO_ANUNCIO)[number];

export interface LinhaDoAviso {
  criado_em: string | null;
  enviado_em: string | null;
  descartado_em: string | null;
}

/**
 * O morador já foi avisado deste anúncio há pouco? Conta o aviso enviado dentro da janela (o dia 30 ainda conta) e o que
 * ainda está na fila (vai sair). O descartado sem envio não avisou ninguém. Data de envio ilegível: conta (fecha a porta).
 */
export function avisadoHaPouco(linhas: readonly LinhaDoAviso[], agora: Date): boolean {
  const janela = DIAS_SEM_REPETIR_AVISO * 86_400_000;
  return linhas.some((l) => {
    if (l.enviado_em) {
      const t = Date.parse(l.enviado_em);
      return !Number.isFinite(t) || agora.getTime() - t <= janela;
    }
    return !l.descartado_em;
  });
}

/** O ciclo do aviso repetido depois da janela: o dia (a chave sem ciclo já foi usada pelo primeiro aviso). */
export function cicloDoAviso(agora: Date): string {
  return agora.toISOString().slice(0, 10);
}

/**
 * V1 (varredura da Code 2): o aviso deste par foi descartado na fila? Contam as linhas criadas desde o par (as de antes
 * são de outro aviso). Sim só se houver um descarte e nenhuma linha enviada ou ainda na fila. Datas ilegíveis não contam;
 * a data do par ilegível dá não (o par segue como antes).
 */
export function avisoDescartadoDesde(linhas: readonly LinhaDoAviso[], desde: string | null): boolean {
  const t0 = Date.parse(String(desde ?? ""));
  if (!Number.isFinite(t0)) return false;
  const depois = linhas.filter((l) => {
    const t = Date.parse(String(l.criado_em ?? ""));
    return Number.isFinite(t) && t >= t0;
  });
  return depois.length > 0 && depois.every((l) => !l.enviado_em && Boolean(l.descartado_em));
}
