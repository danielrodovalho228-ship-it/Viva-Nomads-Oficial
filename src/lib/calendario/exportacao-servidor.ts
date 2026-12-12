import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * E2411 — a VERSÃO do link de exportação do calendário (calendario_exportacao, 0392), lida com o cliente de SERVIÇO (a
 * tabela não tem leitura para ninguém mais). Sem linha: 0, o token de sempre. Falha de leitura: null — quem chama não
 * serve o calendário nem mostra o link (nunca o token de sempre por palpite, que reabriria um link revogado).
 */
export async function versaoDoLinkCalendario(admin: SupabaseClient, propertyId: string): Promise<number | null> {
  const { data, error } = await admin.from("calendario_exportacao").select("versao").eq("property_id", propertyId).maybeSingle();
  if (error) return null;
  const v = Number((data as { versao?: unknown } | null)?.versao ?? 0);
  return Number.isInteger(v) && v >= 0 ? v : null;
}
