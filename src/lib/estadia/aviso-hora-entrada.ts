/*
  E1230, a cura da entrada (decisão do Gerente, 13/12/2026, 23:52 CST: a opção 1, o AVISO). PURO.
  A hora de entrada da estadia vem só das instruções de entrada do contrato (E1230, o leitor único). Quando o contrato
  ainda não tem hora e o anúncio tem, a página da estadia avisa o DONO e leva-o às instruções do contrato. O aviso não
  mostra a hora do anúncio como hora da estadia, e nada se copia do anúncio para o contrato (a opção 2 foi recusada).
  Aparece só enquanto o dono ainda pode gravar a hora: contrato no estado das instruções (podeEditarInstrucoes) e antes
  de a entrada fechar a hora (horaDeEntradaBloqueada, E1238).
*/
import { podeEditarInstrucoes } from "../checkin.ts";

const HORA_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

export const TEXTO_AVISO_HORA_ENTRADA =
  "O horário de entrada do anúncio não aparece na estadia. A estadia mostra só o horário das instruções de entrada do contrato, e este contrato ainda não tem horário.";

export const ROTULO_AVISO_HORA_ENTRADA = "Gravar o horário nas instruções de entrada";

/** O painel "Check-in: instruções de entrada" da página do contrato do dono. */
export const HREF_INSTRUCOES_DO_CONTRATO = (contratoId: string): string => `/dashboard/contratos/${contratoId}#checkin-painel`;

export function deveAvisarHoraDeEntrada(p: {
  papel: "proprietario" | "inquilino";
  status: string;
  horaDoContrato: string | null;
  horaDoAnuncio: string | null;
  entradaBloqueada: boolean;
}): boolean {
  if (!podeEditarInstrucoes({ papel: p.papel, status: p.status })) return false;
  if ((p.horaDoContrato ?? "").trim()) return false;
  if (!HORA_RE.test((p.horaDoAnuncio ?? "").trim())) return false;
  return !p.entradaBloqueada;
}
