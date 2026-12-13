/**
 * Menu telas 5 e 12 (SERVER-ONLY, sem "use server": lida pelo bloco de servidor em Segurança e verificações).
 * As casas da pessoa e as qualificações delas (o documento de cada casa), da mais recente para a mais antiga.
 * A tabela de qualificações só tem leitura do admin pela RLS (0042): o cliente de serviço lê, sempre filtrado pela
 * própria pessoa (a mesma leitura do "ver_status_documento" da Viva).
 */
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { documentosDasCasas, type DocumentoDaCasa } from "@/lib/documento/documentos-das-casas";

export async function lerDocumentosDasCasas(): Promise<DocumentoDaCasa[]> {
  const supabase = await createClient();
  const admin = createAdminClient();
  if (!supabase || !admin) return [];
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return [];
  const [{ data: casas }, { data: linhas }] = await Promise.all([
    admin.from("properties").select("id, title").eq("owner_id", user.id),
    admin
      .from("qualification_checklists")
      .select("property_id, document_status")
      .eq("owner_id", user.id)
      .order("created_at", { ascending: false })
      .limit(500),
  ]);
  return documentosDasCasas(
    (casas ?? []) as { id: string; title: string | null }[],
    (linhas ?? []) as { property_id: string | null; document_status: string | null }[],
  );
}
