/*
  E1289 (acréscimo T, ESPEC-E1289-v4 secção 8.3): a leitura de UM contrato para o botão "Cancelar a cobrança da taxa" da
  página do contrato no admin (carregada por carregarContratoAdmin, depois da guarda da equipe). Só leitura; sem dependências
  pesadas, para o pacote de provas não arrastar a rotina.
*/
import type { SupabaseClient } from "@supabase/supabase-js";

/** E1289 (acréscimo T): o estado da taxa por cancelar de UM contrato — para o botão da página do contrato. null = nada a cancelar (ou leitura falhou: o botão não aparece, a linha da Central continua). */
export async function taxaACancelarDoContrato(admin: SupabaseClient, contratoId: string): Promise<"pendente" | "vencido" | null> {
  const { data: c, error } = await admin.from("contratos").select("id, lead_id, proposta_id, status, assinado_proprietario_em, assinado_inquilino_em").eq("id", contratoId).maybeSingle();
  const ct = c as { lead_id: string | null; proposta_id: string | null; status: string; assinado_proprietario_em?: string | null; assinado_inquilino_em?: string | null } | null;
  if (error || !ct || ct.status !== "cancelado" || !ct.lead_id || (ct.assinado_proprietario_em && ct.assinado_inquilino_em)) return null;
  const { data: txs, error: eT } = await admin.from("cobrancas_fechamento").select("proposta_id, status").eq("tipo", "comissao").eq("lead_id", ct.lead_id);
  if (eT) return null;
  const t = ((txs ?? []) as { proposta_id: string | null; status: string }[]).find((x) => (x.proposta_id ?? null) === (ct.proposta_id ?? null));
  return t && (t.status === "pendente" || t.status === "vencido") ? t.status : null;
}
