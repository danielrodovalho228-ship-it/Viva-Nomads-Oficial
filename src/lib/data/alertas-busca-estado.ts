/*
  E1316 (ORDEM-DUET-1943, correção do coordenador): o estado de um alerta de busca salva (uma linha de
  alertas_busca_envios), para o número do admin.
   - "cortado": o interruptor "Avisos por e-mail" cortou o envio (cortado_em preenchido, 0384) — o alerta chegou só ao sino.
   - "enviado": enviado_em preenchido e cortado_em vazio.
   - "descartado": o aviso foi descartado na fila (V3, descartado_em, 0395) — ninguém foi avisado; fora das duas contas.
   - "pendente": ainda sem enviado_em — fora das duas contas.
*/
export type EstadoDoAlertaBusca = "enviado" | "cortado" | "descartado" | "pendente";
/** descartado_em é opcional: as linhas lidas antes da 0395 aplicada não a trazem. */
export type LinhaDoAlertaBusca = { enviado_em: string | null; cortado_em: string | null; descartado_em?: string | null };

export function estadoDoAlertaBusca(l: LinhaDoAlertaBusca): EstadoDoAlertaBusca {
  if (l.descartado_em) return "descartado";
  if (l.cortado_em) return "cortado";
  if (l.enviado_em) return "enviado";
  return "pendente";
}

export function contarAlertasBusca(linhas: LinhaDoAlertaBusca[]): { enviados: number; cortados: number } {
  const c = { enviados: 0, cortados: 0 };
  for (const l of linhas) {
    const e = estadoDoAlertaBusca(l);
    if (e === "enviado") c.enviados++;
    else if (e === "cortado") c.cortados++;
  }
  return c;
}
