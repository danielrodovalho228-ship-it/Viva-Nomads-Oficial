import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { pendenciasDoDono, type ConversaPendencias, type EntradaPendencias, type PendenciasDoDono } from "@/lib/painel/pendencias-dono";

/*
  E1425, fatia 3 — as fontes do bloco "Pendências", lidas no servidor. Sem "use server": função interna.
  O dono vem da SESSÃO; o cliente de serviço só lê o que é dos imóveis desse dono.
   • Imóveis e anúncios pausados ← properties (id, title, status, pausa_motivo).
   • Documentos ← qualification_checklists do dono (property_id, document_status), do mais recente para o mais antigo.
   • Mensagens ← as conversas que o Início já leu (listConversations), passadas por quem chama.
  Qualquer falha de leitura LANÇA: o Início mostra "sem leitura", nunca "nada pendente".
*/

const VAZIO: EntradaPendencias = { imoveis: [], documentos: [] };

function exigir<T>(r: { data: T | null; error: { message: string } | null }, fonte: string): T {
  if (r.error) throw new Error(`pendências (${fonte}): ${r.error.message}`);
  return (r.data ?? []) as T;
}

export async function entradaPendenciasDoDono(admin: SupabaseClient, ownerId: string): Promise<EntradaPendencias> {
  if (!ownerId) return VAZIO;
  const imoveis = exigir<{ id: string; title: string | null; status: string | null; pausa_motivo: string | null }[]>(
    await admin.from("properties").select("id, title, status, pausa_motivo").eq("owner_id", ownerId),
    "imóveis",
  );
  if (imoveis.length === 0) return VAZIO;
  const docs = exigir<{ property_id: string | null; document_status: string | null; created_at: string | null }[]>(
    await admin.from("qualification_checklists").select("property_id, document_status, created_at").eq("owner_id", ownerId).order("created_at", { ascending: false }),
    "documentos",
  );
  return {
    imoveis: imoveis.map((i) => ({ id: i.id, titulo: i.title ?? "", status: i.status ?? null, pausaMotivo: i.pausa_motivo ?? null })),
    documentos: [...docs]
      .sort((a, b) => String(b.created_at ?? "").localeCompare(String(a.created_at ?? "")))
      .map((d) => ({ propertyId: d.property_id ?? null, status: d.document_status ?? null })),
  };
}

/** O bloco de quem está na sessão. Sem sessão: null (nada a mostrar). Sem cliente de serviço ou com falha: LANÇA. */
export async function lerPendenciasDoDono(conversas: readonly ConversaPendencias[] | null): Promise<PendenciasDoDono | null> {
  const supabase = await createClient();
  if (!supabase) return null;
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;
  const admin = createAdminClient();
  if (!admin) throw new Error("pendências: sem cliente de serviço");
  return pendenciasDoDono(await entradaPendenciasDoDono(admin, user.id), conversas);
}
