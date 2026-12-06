/*
  E1307 (ORDEM-DUET-1828): o estado de um aviso de pedido compatível (uma linha de pedido_avisos), para o número do admin.
   - "enviada": o e-mail saiu (enviado_em preenchido).
   - "na_fila": canal 'resumo' ainda sem enviado_em — à espera do envio agrupado (não conta como enviada).
   - "cortada": o interruptor "Avisos por e-mail" cortou o envio (canal 'nenhum' com MOTIVO_EMAIL_CORTADO).
   - "sem_envio": nunca foi para envio (sem e-mail, conta pausada) — fora das três contas.
  Sem migração: a coluna motivo_nao_envio (0064) não tem check.
*/
export const MOTIVO_EMAIL_CORTADO = "notificacoes_desligadas";
export const MOTIVO_CONTA_PAUSADA = "conta_pausada";

export type EstadoDoAviso = "enviada" | "na_fila" | "cortada" | "sem_envio";
export type LinhaDoAviso = { canal: string; enviado_em: string | null; motivo_nao_envio: string | null };

export function estadoDoAviso(l: LinhaDoAviso): EstadoDoAviso {
  if (l.enviado_em && (l.canal === "email" || l.canal === "resumo")) return "enviada";
  if (l.canal === "resumo") return "na_fila";
  if (l.canal === "nenhum" && l.motivo_nao_envio === MOTIVO_EMAIL_CORTADO) return "cortada";
  return "sem_envio";
}

export function contarAvisos(linhas: LinhaDoAviso[]): { enviadas: number; na_fila: number; cortadas: number } {
  const c = { enviadas: 0, na_fila: 0, cortadas: 0 };
  for (const l of linhas) {
    const e = estadoDoAviso(l);
    if (e === "enviada") c.enviadas++;
    else if (e === "na_fila") c.na_fila++;
    else if (e === "cortada") c.cortadas++;
  }
  return c;
}
