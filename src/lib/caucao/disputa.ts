/*
  E1261 PR 3 — a disputa dos descontos (PURO). Esta primeira peça: o intervalo que a disputa suspende no prazo dos 30 dias
  (ESPEC-E1261 v21, secção 6; PRONTIDAO-E1261-PR3-v7, 3.6; lote 28; I11 pelo lote 34).
  - Começa na primeira contestação (o envio com contestação, que o PR 2 grava em caucao_prazos.respostas_em).
  - Acaba no aceite do acordo, no registo do resultado, ou na retirada do último item contestado (I11), o que vier primeiro.
  - Aberta, só conta quando a rotina dá "hoje" (a pendência da parte indiscutível); sem ele, não conta, como no E1248.
  O resultado entra na mesma diasDeSuspensao do E1248 (prazos.ts), que soma os intervalos de todas as disputas.
  O relógio da disputa arquivada (pára no arquivamento, volta na retomada; lote 29) é do PR 4, com a prova dele.
*/

export interface ItemDaDisputa {
  status: string;
  /** PR 2: a resposta do morador antes da retirada (caucao_desconto_itens.status_antes_retirada). */
  statusAntes?: string | null;
  retiradoEm?: string | null;
}

/** I11: com item contestado no início e nenhum contestado a ficar, a disputa acabou na retirada do último; senão, null. */
export function fimDaDisputaPelaRetirada(itens: readonly ItemDaDisputa[]): string | null {
  if (itens.some((i) => i.status === "contestado")) return null;
  const retirados = itens.filter((i) => i.status === "retirado" && i.statusAntes === "contestado" && i.retiradoEm).map((i) => i.retiradoEm as string);
  if (!retirados.length) return null;
  return retirados.reduce((a, b) => (Date.parse(b) > Date.parse(a) ? b : a));
}

/** O intervalo da disputa para diasDeSuspensao; null sem contestação, ou sem item contestado. */
export function intervaloDaDisputaDoDesconto(p: {
  contestadoEm: string | null;
  encerradaEm?: string | null;
  itens: readonly ItemDaDisputa[];
  /** yyyy-mm-dd de Brasília: com ele, a disputa aberta conta até hoje. */
  hoje?: string | null;
}): { contestadoEm: string | null; decididoEm: string | null } | null {
  if (!p.contestadoEm) return null;
  // Sem item contestado (agora, ou antes de ser retirado), não houve disputa: o envio com tudo aceito não suspende nada.
  if (!p.itens.some((i) => i.status === "contestado" || (i.status === "retirado" && i.statusAntes === "contestado"))) return null;
  const fins = [p.encerradaEm ?? null, fimDaDisputaPelaRetirada(p.itens)].filter((x): x is string => !!x);
  const fim = fins.length ? fins.reduce((a, b) => (Date.parse(b) < Date.parse(a) ? b : a)) : null;
  // O meio-dia de Brasília: o dia de "hoje" não escorrega para o anterior na conta por dia de Brasília.
  const decididoEm = fim ?? (p.hoje ? `${p.hoje}T12:00:00-03:00` : null);
  return { contestadoEm: p.contestadoEm, decididoEm };
}
