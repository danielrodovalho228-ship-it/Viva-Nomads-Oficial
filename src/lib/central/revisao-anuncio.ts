import { MOTIVO_MAX, MOTIVO_MIN, quandoNoRegisto } from "./registo-acoes.ts";

/**
 * Central da equipe, fatia 1b (mockup tela 2): a revisão de anúncios. O anúncio NOVO não vai ao ar pelo Publicar do dono:
 * fica "Enviado para revisão" (rascunho, fora da busca) até a Central aprovar. Devolver exige o motivo, e o dono corrige
 * e reenvia. Funções puras: o que a tela da Central e a do dono escrevem.
 */
export const ESTADOS_REVISAO = ["aguardando", "aprovado", "devolvido"] as const;
export type EstadoRevisao = (typeof ESTADOS_REVISAO)[number];

export const MSG_ENVIADO_PARA_REVISAO = "Enviado para revisão. A equipe da Viva confere o anúncio, e ele vai ao ar com a aprovação.";

/** "agora mesmo", "há 40 minutos", "há 4 horas", "há 3 dias". */
export function esperaHa(iso: string, agora: Date = new Date()): string {
  const min = Math.floor((agora.getTime() - new Date(iso).getTime()) / 60_000);
  if (!(min >= 1)) return "agora mesmo";
  if (min < 60) return min === 1 ? "há 1 minuto" : `há ${min} minutos`;
  const h = Math.floor(min / 60);
  if (h < 24) return h === 1 ? "há 1 hora" : `há ${h} horas`;
  const d = Math.floor(h / 24);
  return d === 1 ? "há 1 dia" : `há ${d} dias`;
}

/** "hoje às 5h40", "ontem às 17h20", "3 de novembro às 9h12" — no fuso de Brasília (o mesmo relógio do registo). */
export function enviadoQuando(iso: string, agora: Date = new Date()): string {
  const q = quandoNoRegisto(iso, agora);
  const i = q.lastIndexOf(", ");
  return `${q.slice(0, i)} às ${q.slice(i + 2)}`;
}

export type EstadoParaDono = { rotulo: string; texto: string; motivo: string | null };

/** O que o dono vê no anúncio dele enquanto a revisão está à espera ou depois de devolvida. Aprovado: o estado normal. */
export function estadoDoDono(r: { estado: string; motivo: string | null } | null | undefined): EstadoParaDono | null {
  if (r?.estado === "aguardando") {
    return {
      rotulo: "Enviado para revisão",
      texto: "A equipe da Viva confere o anúncio. Ele vai ao ar com a aprovação, e enquanto isso não entra na busca.",
      motivo: null,
    };
  }
  if (r?.estado === "devolvido") {
    return { rotulo: "Devolvido pela Viva", texto: "Corrija o que a equipe pediu e publique de novo: o anúncio volta para a revisão.", motivo: r.motivo };
  }
  return null;
}

const DOCUMENTO: Record<string, string> = { approved: "aprovado", pending: "por rever", rejected: "recusado" };

/** O documento vigente do anúncio, como a ficha da revisão o escreve. */
export function documentoNaRevisao(status: string | null | undefined): string {
  return (status && DOCUMENTO[status]) || "não enviado";
}

/** A linha de um anúncio na fila: "há 2 horas · documento por rever" (sem nota quando o documento está aprovado). */
export function linhaDaFila(i: { enviadoEm: string; documento: string | null }, agora: Date = new Date()): string {
  const espera = esperaHa(i.enviadoEm, agora);
  return i.documento === "approved" ? espera : `${espera} · documento ${documentoNaRevisao(i.documento)}`;
}

export type Devolucao = { ok: true; motivo: string } | { ok: false; erro: string };

/** Devolver sem motivo não é possível (cerca 4): as mesmas medidas do registo de acções. */
export function validarDevolucao(motivo: string | null | undefined): Devolucao {
  const m = (motivo ?? "").trim();
  if (!m) return { ok: false, erro: "Escreva o motivo: o dono precisa de saber o que corrigir." };
  if (m.length < MOTIVO_MIN) return { ok: false, erro: `O motivo precisa de pelo menos ${MOTIVO_MIN} letras.` };
  if (m.length > MOTIVO_MAX) return { ok: false, erro: `O motivo cabe em ${MOTIVO_MAX} caracteres.` };
  return { ok: true, motivo: m };
}

/** A confirmação da decisão, lida do endereço (?feito=): a ficha decidida sai da fila, e a frase não pode sair com ela. */
const FEITO: Record<string, string> = {
  aprovado: "Aprovado: o anúncio está no ar.",
  devolvido: "Devolvido: o dono vê o motivo no anúncio dele.",
};
export function fraseDoFeito(param: string | string[] | undefined): string | null {
  return typeof param === "string" && Object.hasOwn(FEITO, param) ? FEITO[param] : null;
}
