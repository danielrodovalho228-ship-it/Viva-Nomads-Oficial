/*
  E1289 (acréscimo T, ESPEC-E1289-v4 secção 8.2): a escrita do aviso do Asaas na cobrança da taxa (cobrancas_fechamento).
  O aviso de vencimento só muda a cobrança ainda em aberto (pendente ou vencida): nunca ressuscita a taxa cancelada do
  contrato cancelado sem as duas assinaturas. O aviso de pagamento entra sempre — o dinheiro recebido fica registado
  (e a taxa paga depois do cancelamento cai na linha 1 da Central).
*/
import type { SupabaseClient } from "@supabase/supabase-js";

export type DadosDoAviso = { status: "pago" | "vencido"; pago_em?: string | null };

/** Devolve se alguma cobrança mudou. A escrita que falha LANÇA (o aviso volta com 500 e o Asaas reenvia). */
export async function atualizarCobrancaDoAviso(admin: SupabaseClient, externoId: string, dados: DadosDoAviso): Promise<boolean> {
  let q = admin.from("cobrancas_fechamento").update(dados).eq("externo_id", externoId);
  if (dados.status === "vencido") q = q.in("status", ["pendente", "vencido"]);
  const { data, error } = await q.select("lead_id");
  if (error) throw new Error(error.message);
  return (data ?? []).length > 0;
}
