/*
  Central da equipe, fatia 1c (mockup central-equipe-sequencia-completa, tela 3 "Documentos"): o documento por rever.
  Puro, para testar com node --test.
    • O anúncio NOVO vai à revisão com o documento aprovado ou em análise; sem documento (ou recusado) não se envia.
      A Central só o põe no ar com o documento aprovado (decidir_revisao_anuncio confere no banco).
    • Recusar exige o motivo: o registo de acções guarda-o (3 a 500 letras).
*/
import type { StatusDocumento } from "../anuncio/prontidao.ts";

export const TEXTO_DOCUMENTOS_ENVIO =
  "Enquanto o documento está “em análise”, o anúncio fica “Enviado para revisão” e não entra na busca. Sem documento, não se envia a proposta.";
export const TEXTO_DOCUMENTOS_DECISAO =
  "Aprovar liberta o anúncio para a revisão final. Recusar diz ao dono o que corrigir, na tela do anúncio dele.";

/** O documento deixa enviar o anúncio novo à revisão: aprovado, ou em análise pela equipe. */
export function documentoPermiteEnviar(status: StatusDocumento): boolean {
  return status === "approved" || status === "pending";
}

/** A recusa do documento: null = pode recusar; senão, a frase do erro. */
export function validarRecusaDocumento(motivo: string): string | null {
  const m = motivo.trim();
  if (!m) return "Informe o motivo da recusa.";
  if (m.length < 3) return "O motivo precisa de pelo menos 3 letras.";
  if (m.length > 500) return "O motivo cabe em 500 caracteres.";
  return null;
}

/** O que getMyDocumentStatus devolve (o estado vigente e o envio mais novo). */
export interface EstadoDoDocumentoDoDono {
  status: StatusDocumento;
  reason: string | null;
  novo: "pending" | "rejected" | null;
  motivoNovo: string | null;
}

/** O motivo da recusa do documento para o dono ("" = recusado sem motivo gravado); null = não está recusado. */
export function motivoDaRecusaDoDocumento(r: EstadoDoDocumentoDoDono): string | null {
  if (r.status === "rejected") return r.reason?.trim() ?? "";
  if (r.novo === "rejected") return r.motivoNovo?.trim() ?? "";
  return null;
}

export function fraseRecusaDocumento(motivo: string): string {
  const m = motivo.trim();
  return `A Viva recusou o documento${m ? `: ${m.replace(/[.\s]+$/, "")}` : ""}. Envie outro documento para o anúncio seguir para a revisão.`;
}
