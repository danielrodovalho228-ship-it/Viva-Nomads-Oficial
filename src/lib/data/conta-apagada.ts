import "server-only";
import { createClient } from "@/lib/supabase/server";

/**
 * E1360 (nuance do coordenador, 09/12): a marca de conta apagada (E1349, profiles.apagada_em) de quem lê. Sem sessão ou
 * sem Supabase (modo demonstração), null. Falha ao ler a marca sobe como erro: a conta não passa por "viva" sem prova.
 */
export async function apagadaEmDoLeitor(): Promise<string | null> {
  const supabase = await createClient();
  if (!supabase) return null;
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;
  const { data, error } = await supabase
    .from("profiles")
    .select("apagada_em")
    .eq("id", user.id)
    .maybeSingle();
  if (error) throw new Error("Não foi possível conferir a sua conta agora.");
  return (data as { apagada_em?: string | null } | null)?.apagada_em ?? null;
}
