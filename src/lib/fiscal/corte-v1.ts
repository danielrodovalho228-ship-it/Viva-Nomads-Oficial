/*
  V1-documentos (decisão do coordenador, 16/12): nos documentos emitidos, o nome da vistoria é escolhido pela data de
  emissão. Emitido antes do corte: "Conferência" (o texto e o hash de antes não mudam). Emitido no corte ou depois:
  "Vistoria". Sem data, ou com data ilegível, fica o texto de antes.
  Regra do coordenador (16/12): o corte é sempre 00:00 de Brasília do dia SEGUINTE à publicação em produção do PR
  "V1-documentos" (#4830). Corte depois da publicação é seguro; antes, nunca. Registado aqui e no PR; a trava V1D-6
  fixa o valor, que não se mexe depois da fusão. Não é preciso versionar cada texto.
*/
import { instanteBRT } from "../datas-brasilia.ts";

/** O dia do corte: o dia seguinte à fusão/publicação do #4830 (fusão em 16/12/2026). Fixo: a V1D-6 falha se mudar. */
export const DIA_CORTE_V1 = "2026-12-17";
/** O instante do corte: 00:00 de Brasília do DIA_CORTE_V1, em ISO. */
export const CORTE_V1_DOCUMENTOS = (instanteBRT(DIA_CORTE_V1) as Date).toISOString();

/** O documento foi emitido no corte ou depois? Sem data legível: não (fica o texto de antes). */
export function depoisDoCorteV1(emitidoEm: string | Date | null | undefined): boolean {
  if (emitidoEm == null || emitidoEm === "") return false;
  const t = emitidoEm instanceof Date ? emitidoEm.getTime() : Date.parse(emitidoEm);
  return Number.isFinite(t) && t >= Date.parse(CORTE_V1_DOCUMENTOS);
}
