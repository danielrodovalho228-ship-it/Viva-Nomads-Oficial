/*
  E1460 fatia 2 — os dados fiscais do proprietário no recibo (ordem de construção do documento fiscal, classe B). PURO
  (node --test). Sem o nome e o documento completo do proprietário (CPF válido; ou CNPJ, razão social e CPF do
  representante válidos — a mesma regra de documentoCompleto, a fonte única do contrato, da cobrança e do fiscal), não
  sai recibo com campos em branco ("Não informado"): a emissão para com este motivo e aparece uma pendência na conta do
  proprietário. Com os dados gravados, os recibos à espera saem.
*/
import { documentoCompleto, type PerfilDocumento } from "../documento-pessoa.ts";

/** O motivo da emissão parada (fila "Documentos com falha" do admin e a pendência do proprietário). */
export const MOTIVO_SEM_DADOS_FISCAIS = "faltam os dados fiscais do proprietário";

export type PerfilFiscal = PerfilDocumento & { full_name?: string | null };

/** O proprietário tem os dados que o recibo leva? Nome não vazio e documento completo. */
export function dadosFiscaisCompletos(p: PerfilFiscal | null | undefined): boolean {
  if (!p) return false;
  if (!String(p.full_name ?? "").trim()) return false;
  return documentoCompleto(p);
}

/** A pendência na conta do proprietário, com quantos recibos esperam pelos dados. null = nenhuma. */
export function textoPendenciaDadosFiscais(recibosAEspera: number): string | null {
  if (!(recibosAEspera > 0)) return null;
  // Texto do coordenador em PT-BR (#4621).
  const n = recibosAEspera === 1 ? "1 recibo de pagamento está aguardando" : `${recibosAEspera} recibos de pagamento estão aguardando`;
  return `Complete seu nome e seu documento (CPF ou CNPJ): ${n} esses dados. Sem eles, o recibo não é emitido.`;
}
