import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";

/** Central, fatia 4a: os alertas abertos (0403), do mais antigo para o mais novo. Lê com a chave de serviço. */
export interface AlertaAberto {
  id: number;
  titulo: string;
  detalhe: string | null;
  aberto_em: string;
}

export async function lerAlertasAbertos(servico: SupabaseClient): Promise<AlertaAberto[]> {
  const { data, error } = await servico
    .from("alertas_central")
    .select("id, titulo, detalhe, aberto_em")
    .is("fechado_em", null)
    .order("aberto_em", { ascending: true })
    .limit(50);
  if (error) throw error;
  return (data ?? []) as AlertaAberto[];
}

export async function contarAlertasAbertos(servico: SupabaseClient): Promise<number> {
  const { count, error } = await servico.from("alertas_central").select("id", { count: "exact", head: true }).is("fechado_em", null);
  if (error) throw error;
  return count ?? 0;
}
