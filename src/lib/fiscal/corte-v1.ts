/*
  V1-documentos (decisão do coordenador, 16/12): nos documentos emitidos, o nome da vistoria é escolhido pela data de
  emissão. Emitido antes do corte: "Conferência" (o texto e o hash de antes não mudam). Emitido no corte ou depois:
  "Vistoria". Sem data, ou com data ilegível, fica o texto de antes.
  A data de corte é a data da fusão do PR "V1-documentos", registada aqui e no PR. Não é preciso versionar cada texto.
*/

/** O instante do corte (00:00 de Brasília do dia da fusão do PR "V1-documentos"). */
export const CORTE_V1_DOCUMENTOS = "2026-12-18T03:00:00.000Z";

/** O documento foi emitido no corte ou depois? Sem data legível: não (fica o texto de antes). */
export function depoisDoCorteV1(emitidoEm: string | Date | null | undefined): boolean {
  if (emitidoEm == null || emitidoEm === "") return false;
  const t = emitidoEm instanceof Date ? emitidoEm.getTime() : Date.parse(emitidoEm);
  return Number.isFinite(t) && t >= Date.parse(CORTE_V1_DOCUMENTOS);
}
