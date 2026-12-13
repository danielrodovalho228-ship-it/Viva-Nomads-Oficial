/*
  Menu telas 5 e 12 (Documentos e verificação), PURO: o documento de cada casa, ao lado da identidade.
  O estado é o que VALE (E-DOC-VIGENTE, statusPorImovel): um envio novo recusado ou em análise não derruba o aprovado.
  Ordem: o que pede ação primeiro (falta, corrigir), depois o que espera a Viva, por fim o que está em dia.
*/
import { statusPorImovel, type StatusDocumento } from "./vigente.ts";

export type EstadoDocumentoCasa = "falta" | "corrigir" | "analise" | "ok";

export interface DocumentoDaCasa {
  id: string;
  titulo: string;
  estado: EstadoDocumentoCasa;
  rotulo: string;
  detalhe: string;
  href: string;
}

export const TEXTO_POR_QUE_DOCUMENTO = "O documento da casa prova que você pode anunciar aquela casa.";

const POR_STATUS: Record<StatusDocumento, { estado: EstadoDocumentoCasa; rotulo: string; detalhe: string }> = {
  none: { estado: "falta", rotulo: "Falta enviar", detalhe: "o cadastro pede este documento para seguir" },
  rejected: { estado: "corrigir", rotulo: "Corrigir", detalhe: "o documento voltou com um motivo; envie um novo" },
  pending: { estado: "analise", rotulo: "Em análise", detalhe: "recebido, em conferência pela Viva" },
  approved: { estado: "ok", rotulo: "Em dia", detalhe: "recebido e conferido" },
};

const ORDEM: readonly EstadoDocumentoCasa[] = ["falta", "corrigir", "analise", "ok"];

/** `linhas`: as qualificações das casas da pessoa, da mais recente para a mais antiga. */
export function documentosDasCasas(
  casas: readonly { id: string; title: string | null }[],
  linhas: readonly { property_id: string | null; document_status: string | null }[],
): DocumentoDaCasa[] {
  const status = statusPorImovel(linhas);
  return casas
    .map((c) => ({
      id: c.id,
      titulo: c.title?.trim() || "Casa sem título",
      ...POR_STATUS[status.get(c.id) ?? "none"],
      href: `/dashboard/imoveis/${c.id}/editar`,
    }))
    .sort((a, b) => ORDEM.indexOf(a.estado) - ORDEM.indexOf(b.estado));
}
