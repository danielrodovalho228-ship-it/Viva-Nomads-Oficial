/*
  Retirar a contraproposta (decisão do Gerente sobre a dúvida do #4602; mockup 12 aprovado pelo Daniel). PURO.
  Quem fez a última contraproposta pode retirá-la enquanto a outra parte não respondeu. Retirar apaga a contraproposta
  e a proposta volta ao estado de ANTES dela: a rodada anterior, o status de então ("contraproposta" se a anterior já
  era uma; "vista" ou "enviada" se a anterior era a 1.ª versão) e o prazo que essa rodada tinha. Nenhum aviso novo.
*/
import type { Autor, StatusProposta } from "./regras.ts";
import { validaAteDe } from "./regras.ts";

export const MSG_RETIRAR_NAO_PODE = "Só dá para retirar a sua contraproposta enquanto a outra parte não respondeu.";
export const MSG_RETIRAR_EXPIROU = "Esta proposta expirou.";
export const MSG_RETIRAR_MUDOU = "A proposta mudou enquanto você respondia. Abra de novo.";

export type EstadoAnterior = { ok: true; status: StatusProposta; versaoAtual: number; validaAte: string } | { ok: false; erro: string };

export function estadoAntesDaContraproposta(e: {
  status: StatusProposta;
  versaoAtual: number;
  quem: Autor;
  autorUltimaVersao: Autor;
  vistoEm: string | null;
  validadeDias: number;
  /** O prazo da contraproposta que se quer retirar. */
  validaAte: string | null;
  /** Quando a rodada anterior foi criada: o prazo dela recomeça daí, como quando foi enviada. Sem ela, não há para onde voltar. */
  criadaEmAnterior: string | null;
  agora: Date;
}): EstadoAnterior {
  if (e.status !== "contraproposta" || e.versaoAtual < 2 || e.quem !== e.autorUltimaVersao) return { ok: false, erro: MSG_RETIRAR_NAO_PODE };
  if (e.validaAte && Date.parse(e.validaAte) <= e.agora.getTime()) return { ok: false, erro: MSG_RETIRAR_EXPIROU };
  // Pista 3 (V7): sem a rodada anterior (ou com a data ilegível) não há estado para onde voltar.
  const criadaAnterior = e.criadaEmAnterior ? Date.parse(e.criadaEmAnterior) : Number.NaN;
  if (!Number.isFinite(criadaAnterior)) return { ok: false, erro: MSG_RETIRAR_MUDOU };
  const versaoAtual = e.versaoAtual - 1;
  const status: StatusProposta = versaoAtual >= 2 ? "contraproposta" : e.vistoEm ? "vista" : "enviada";
  return { ok: true, status, versaoAtual, validaAte: validaAteDe(e.validadeDias, new Date(criadaAnterior)) };
}

/** O começo do cartão que a contraproposta deixou na conversa (o texto que responderProposta grava). */
export function inicioDoCartaoDaContraproposta(numero: string, versao: number): string {
  return `Contraproposta ${numero} (versão ${versao}).`;
}
