/*
  Mensagens, fatia 3 — os estados da conversa, do lado de quem pediu (mockups mensagens-sequencia-completa, telas 11 e 15).
  • Pedido recusado (tela 11): o cartão "Não foi desta vez" com "Ver casas parecidas". Do lado do morador a casa nunca
    escreve "recusou" (recusarCandidatura: "o estado é digno"), e o motivo da recusa é só do dono — nunca entra aqui.
  • Anúncio pausado (tela 15): "O anúncio foi pausado. A conversa continua aberta" e "O que muda". Pausar mantém o que
    está em andamento (pausarAnuncio), por isso "o seu pedido, se existir, fica como estava".
  • Só na conversa do morador (papel "inquilino") e sem contrato: com contrato, quem fala é a estadia.
  Regra pura, sem React nem banco.
*/
import { horaDaBolha } from "./hora-da-bolha.ts";

export type EstadoDaConversa =
  | { tipo: "pedido_recusado"; quando: string | null; cidade: string | null; entrada: string | null }
  | { tipo: "anuncio_pausado"; peloDono: boolean; cidade: string | null; entrada: string | null };

export interface EntradaDoEstado {
  papel: string | undefined;
  contratoId: string | undefined;
  /** O pedido (lead) do morador neste imóvel: status cru ('new' | 'accepted' | 'rejected'). */
  pedido: { status: string; rejectedAt: string | null; inicioDesejado: string | null } | null;
  /** O anúncio: status cru ('draft' | 'active' | 'paused') e o motivo da pausa (0223). */
  anuncio: { status: string; pausaMotivo: string | null; cidade: string | null } | null;
}

const DATA = /^\d{4}-\d{2}-\d{2}$/;
const limpo = (s: string | null | undefined) => {
  const t = String(s ?? "").trim();
  return t ? t : null;
};

export function estadoDaConversa(e: EntradaDoEstado): EstadoDaConversa | null {
  if (e.papel !== "inquilino" || e.contratoId) return null;
  const cidade = limpo(e.anuncio?.cidade);
  const entrada = e.pedido?.inicioDesejado && DATA.test(e.pedido.inicioDesejado) ? e.pedido.inicioDesejado : null;
  if (e.pedido?.status === "rejected") return { tipo: "pedido_recusado", quando: e.pedido.rejectedAt ?? null, cidade, entrada };
  if (e.anuncio?.status === "paused") return { tipo: "anuncio_pausado", peloDono: e.anuncio.pausaMotivo === "dono", cidade, entrada };
  return null;
}

/** "Ver casas parecidas": a busca pelos parâmetros que a /buscar lê ao abrir (`local` e `entrada`). */
export function hrefCasasParecidas(cidade: string | null | undefined, entrada: string | null | undefined): string {
  const q = new URLSearchParams();
  const c = limpo(cidade);
  if (c) q.set("local", c);
  if (entrada && DATA.test(entrada)) q.set("entrada", entrada);
  const s = q.toString();
  return s ? `/buscar?${s}` : "/buscar";
}

export const TITULO_RECUSADO = "Não foi desta vez";
export const LINHA_RECUSADO = "O pedido não seguiu adiante";
export const BOTAO_CASAS_PARECIDAS = "Ver casas parecidas";

export function corpoRecusado(cidade: string | null | undefined, mesmasDatas: boolean): string {
  const c = limpo(cidade);
  return `O seu pedido ficou tratado e guardado. Quer ver casas parecidas${c ? ` em ${c}` : ""}${mesmasDatas ? ", nas mesmas datas" : ""}?`;
}

export const LINHA_PAUSADO = "O anúncio foi pausado. A conversa continua aberta";
export const TITULO_PAUSADO = "O que muda";
export const CORPO_PAUSADO =
  "O anúncio saiu da busca e não recebe pedidos novos. A sua conversa fica, e se o anúncio voltar, ela continua do mesmo ponto. O seu pedido, se existir, fica como estava.";

export function rotuloDoPausado(peloDono: boolean): string {
  return peloDono ? "Anúncio pausado pelo proprietário" : "Anúncio pausado";
}

/** "Hoje, 14:05" hoje; nos outros dias, a hora da bolha ("Ontem, 14:05", "02/11, 14:05"). */
export function quandoDoEstado(iso: string | null | undefined, agora: Date = new Date()): string | null {
  const h = horaDaBolha(iso, agora);
  if (!h) return null;
  return /^\d{2}:\d{2}$/.test(h) ? `Hoje, ${h}` : h;
}

export function linhaDoRecusado(iso: string | null | undefined, agora: Date = new Date()): string {
  const q = quandoDoEstado(iso, agora);
  return q ? `${q} · ${LINHA_RECUSADO}` : LINHA_RECUSADO;
}
