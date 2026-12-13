/*
  Segurança F2c — a trava do dinheiro, lida e gravada no servidor (cliente admin; sem "use server": as ações importam
  daqui). A regra é pura (aparelho-novo.ts#travaAtiva): ativa até um laudo de identidade confirmado depois dela.
  A leitura que falha conta como TRAVADO: na dúvida, o dinheiro não mexe.
*/
import type { SupabaseClient } from "@supabase/supabase-js";
import { createAdminClient } from "@/lib/supabase/admin";
import { integracoesSimuladas } from "@/lib/integracoes";
import type { LaudoCafGravado } from "@/lib/documento/conferencia-matricula";
import { estadoIdentidadeDe } from "@/lib/identidade/estado";
import { travaAtiva } from "@/lib/seguranca/aparelho-novo";

export async function estadoDaTrava(admin: SupabaseClient, userId: string): Promise<{ ativa: boolean; desde: string | null }> {
  const { data: trava, error } = await admin.from("travas_dinheiro").select("desde").eq("user_id", userId).maybeSingle();
  if (error) return { ativa: true, desde: null };
  if (!trava) return { ativa: false, desde: null };
  const desde = String((trava as { desde: string }).desde);
  const [{ data: perfil, error: e1 }, { data: laudo, error: e2 }] = await Promise.all([
    admin.from("profiles").select("is_teste").eq("id", userId).maybeSingle(),
    admin.from("tenant_verifications").select("caf_result, traffic_light, valid_until, created_at").eq("tenant_id", userId).order("created_at", { ascending: false }).limit(1).maybeSingle(),
  ]);
  if (e1 || e2) return { ativa: true, desde };
  const l = (laudo as (LaudoCafGravado & { created_at: string }) | null) ?? null;
  const simulavel = (perfil as { is_teste?: boolean } | null)?.is_teste === true || integracoesSimuladas();
  // A conferência da equipe (is_verified) NÃO entra: já existia antes da trava.
  const confirmada = l ? estadoIdentidadeDe(l, simulavel, new Date(), false).estado === "confirmada" : false;
  return { ativa: travaAtiva({ desde }, l ? { criadoEm: String(l.created_at), confirmada } : null), desde };
}

export async function dinheiroTravado(userId: string): Promise<boolean> {
  const admin = createAdminClient();
  if (!admin) return true;
  return (await estadoDaTrava(admin, userId)).ativa;
}

/** Grava (ou renova) a trava: a data passa a ser agora, e só um laudo confirmado depois dela destrava. */
export async function travarDinheiro(admin: SupabaseClient, userId: string, alertaId: string | null): Promise<boolean> {
  const { error } = await admin.from("travas_dinheiro").upsert({ user_id: userId, desde: new Date().toISOString(), alerta_id: alertaId }, { onConflict: "user_id" });
  return !error;
}

/** O "Não fui eu" da lista de sessões (F1b) segue o mesmo caminho: trava o dinheiro. */
export async function travarDinheiroDaSessao(userId: string): Promise<boolean> {
  const admin = createAdminClient();
  if (!admin) return false;
  return travarDinheiro(admin, userId, null);
}
