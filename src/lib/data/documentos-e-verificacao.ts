import "server-only";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { estadoIdentidade } from "@/lib/identidade/estado-servidor";
import { statusPorImovel } from "@/lib/documento/vigente";
import { identidadeNaLista, linhaDaIdentidade, linhaDoDocumentoDaCasa, type LinhaDocumentoConta } from "@/lib/conta/documentos-e-verificacao";
import { IDENTIDADE_FORNECEDOR_CONTRATADO } from "@/lib/flags";

/*
  Menu, tela 12: o que a Conta › Documentos e verificação mostra. A identidade pela fonte única (estadoIdentidade, com o
  cliente de serviço, como nas outras telas) e o documento de cada casa da pessoa pelo estado da regra única
  (statusPorImovel sobre qualification_checklists, a mesma leitura da prontidão). Uma leitura que falha não inventa
  estado: a identidade sai "Não foi possível ler agora" e as casas saem com o aviso de falha (casasFalhou).
*/
export interface DocumentosDaConta {
  /** §34: null enquanto não há fornecedor de identidade contratado (a linha fica escondida, não apagada). */
  identidade: LinhaDocumentoConta | null;
  casas: LinhaDocumentoConta[];
  casasFalhou: boolean;
}

export async function documentosDaConta(): Promise<DocumentosDaConta | null> {
  const supabase = await createClient();
  if (!supabase) return null;
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;
  const admin = createAdminClient();
  const [ident, imoveis, docs] = await Promise.all([
    admin ? estadoIdentidade(admin, user.id).catch(() => null) : Promise.resolve(null),
    supabase.from("properties").select("id, title, created_at").eq("owner_id", user.id).order("created_at", { ascending: false }),
    supabase.from("qualification_checklists").select("property_id, document_status, created_at").eq("owner_id", user.id).order("created_at", { ascending: false }),
  ]);
  const casasFalhou = !!imoveis.error || !!docs.error;
  const status = statusPorImovel(((docs.data ?? []) as { property_id: string | null; document_status: string | null }[]));
  const casas = casasFalhou
    ? []
    : ((imoveis.data ?? []) as { id: string; title: string | null }[]).map((c) => linhaDoDocumentoDaCasa({ id: c.id, titulo: c.title }, status.get(c.id)));
  return { identidade: identidadeNaLista(linhaDaIdentidade(ident), IDENTIDADE_FORNECEDOR_CONTRATADO), casas, casasFalhou };
}
