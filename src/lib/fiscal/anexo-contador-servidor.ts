import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { BUCKET_DOCUMENTOS } from "@/lib/fiscal/emitir";
import { caminhoDoAnexoContador, PASTA_ANEXO_CONTADOR, SEGUNDOS_LINK_ANEXO_CONTADOR, validarAnexoContador } from "@/lib/fiscal/anexo-contador";

/*
  E1460 fatia 3 — o anexo do documento do contador (SERVER-ONLY). A leitura do recibo passa pela SESSÃO da pessoa (o RLS
  dos documentos: só as partes); o arquivo vai e vem do bucket privado pelo cliente de serviço. Nada aqui cria pendência.
*/

type Admin = NonNullable<ReturnType<typeof createAdminClient>>;
type Cliente = Pick<Admin, "from">;
export interface Contexto {
  /** O cliente da sessão da pessoa (o RLS decide o que ela vê). */
  sessao: Cliente;
  admin: Admin;
  userId: string;
}

async function reciboDaPessoa(c: Contexto, documentoId: string) {
  if (!/^[0-9a-f-]{36}$/i.test(documentoId)) return null;
  const { data, error } = await c.sessao.from("documentos_fiscais").select("id, tipo, owner_id, tenant_id, anulado_em").eq("id", documentoId).maybeSingle();
  if (error || !data) return null;
  const d = data as { id: string; tipo: string; owner_id: string | null; tenant_id: string | null; anulado_em: string | null };
  // O RLS também deixa o admin ler; o anexo é só das duas partes.
  if (d.owner_id !== c.userId && d.tenant_id !== c.userId) return null;
  return d;
}

/** O proprietário CNPJ anexa (ou troca) o documento do contador de um recibo de aluguel dele. */
export async function anexarDocumentoDoContador(c: Contexto, documentoId: string, arquivo: { tipo: string; tamanho: number; bytes: Uint8Array }): Promise<{ ok: true } | { ok: false; erro: string }> {
  const d = await reciboDaPessoa(c, documentoId);
  if (!d || d.owner_id !== c.userId) return { ok: false, erro: "Só o proprietário do recibo anexa o documento do contador." };
  if (d.tipo !== "recibo_aluguel") return { ok: false, erro: "O documento do contador vai só no recibo de aluguel." };
  if (d.anulado_em) return { ok: false, erro: "Este recibo foi anulado." };
  const { data: perfil, error: ePerfil } = await c.sessao.from("profiles").select("person_type").eq("id", c.userId).maybeSingle();
  if (ePerfil) return { ok: false, erro: "Não foi possível conferir a sua conta agora. Tente de novo." };
  if ((perfil as { person_type?: string | null } | null)?.person_type !== "pj") return { ok: false, erro: "O documento do contador é para proprietário com CNPJ." };
  const v = validarAnexoContador(arquivo);
  if (!v.ok) return v;
  const { error } = await c.admin.storage.from(BUCKET_DOCUMENTOS).upload(caminhoDoAnexoContador(d.id), arquivo.bytes, { contentType: arquivo.tipo, upsert: true });
  if (error) return { ok: false, erro: "Não foi possível guardar o arquivo agora. Tente de novo." };
  return { ok: true };
}

/** A ligação assinada (curta) do anexo, só para as partes; null sem anexo ou sem acesso. */
export async function linkDoAnexoContador(c: Contexto, documentoId: string): Promise<string | null> {
  const d = await reciboDaPessoa(c, documentoId);
  if (!d) return null;
  const { data, error } = await c.admin.storage.from(BUCKET_DOCUMENTOS).createSignedUrl(caminhoDoAnexoContador(d.id), SEGUNDOS_LINK_ANEXO_CONTADOR, { download: true });
  if (error || !data) return null;
  return data.signedUrl;
}

/** Quais destes recibos têm anexo do contador (para a tela). Leitura que falha: nenhum (o recibo vale sem ele). */
export async function recibosComAnexoContador(admin: Admin, ids: string[]): Promise<Set<string>> {
  const achados = await Promise.all(
    ids.map(async (id) => {
      const { data, error } = await admin.storage.from(BUCKET_DOCUMENTOS).list(PASTA_ANEXO_CONTADOR, { search: id, limit: 1 });
      return !error && ((data ?? []) as { name: string }[]).some((o) => o.name === id) ? id : null;
    }),
  );
  return new Set(achados.filter((x): x is string => !!x));
}
