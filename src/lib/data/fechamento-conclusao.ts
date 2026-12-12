/*
  Ponto 7a (0394): o que a conclusão de uma cobrança do fechamento grava em cobrancas_fechamento. PURO.
  A cobrança da TAXA leva o valor cobrado, com a origem "criacao" (o registo nasce com a cobrança). O registo do
  contrato não tem valor. Um valor desconhecido ou inválido não se inventa: fica nulo, para a recuperação só de leitura
  junto do fornecedor (scripts/cobrancas/recuperar-valores.ts).
*/
export type TipoFechamento = "comissao" | "contrato";
export type DadosDaConclusao = { externo_id: string; valor?: number; valor_origem?: "criacao" };

export function dadosDaConclusao(tipo: TipoFechamento, externoId: string, valor?: number | null): DadosDaConclusao {
  if (tipo !== "comissao" || typeof valor !== "number" || !Number.isFinite(valor) || valor < 0) return { externo_id: externoId };
  return { externo_id: externoId, valor, valor_origem: "criacao" };
}
