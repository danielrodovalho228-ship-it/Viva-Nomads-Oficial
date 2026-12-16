/*
  E1460 fatia 6 — o que o admin vê de um documento do contrato: SÓ o estado (gerado, em falta ou erro), nunca o conteúdo.
  O documento de cada pagamento confirmado vem do número emitido; o erro, da linha aberta na fila "Documentos com falha".
*/
export type EstadoDocumento = "gerado" | "em_falta" | "erro";

export const ROTULO_ESTADO_DOCUMENTO: Record<EstadoDocumento, string> = {
  gerado: "documento gerado",
  em_falta: "documento em falta",
  erro: "documento com erro",
};

/** O estado do documento de um pagamento. Anulado ou ainda por confirmar pelo inquilino: sem estado (não há documento a esperar). */
export function estadoDoDocumento(p: { confirmadoEm: string | null; anuladoEm?: string | null; documento?: string | null }, falhaAberta: boolean): EstadoDocumento | null {
  if (p.anuladoEm || !p.confirmadoEm) return null;
  if (p.documento) return "gerado";
  return falhaAberta ? "erro" : "em_falta";
}
