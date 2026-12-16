import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * Central, fatia 1b: o servidor da revisão de anúncios. Grava SÓ pelas funções da 0397, com a chave de serviço:
 * enviar_anuncio_para_revisao (o dono publica o anúncio novo) e decidir_revisao_anuncio (a Central aprova ou devolve,
 * com o registo de acções escrito na mesma transação).
 */
export type Envio = { ok: true } | { ok: false; erro: string };

const MSG_ENVIO_FALHOU = "Não foi possível enviar o anúncio para a revisão agora. Tente de novo em instantes.";

/** Envia o anúncio novo do dono para a revisão. Reenviar com uma revisão já à espera não duplica. */
export async function enviarParaRevisao(servico: SupabaseClient | null, propertyId: string, ownerId: string): Promise<Envio> {
  if (!servico) return { ok: false, erro: MSG_ENVIO_FALHOU };
  const { error } = await servico.rpc("enviar_anuncio_para_revisao", { p_property: propertyId, p_owner: ownerId });
  if (error) {
    console.error("[enviarParaRevisao]", error.code, error.message);
    return { ok: false, erro: MSG_ENVIO_FALHOU };
  }
  return { ok: true };
}

export type Decisao = { autorId: string; propertyId: string; decisao: "aprovar" | "devolver"; motivo?: string | null };
export type ResultadoDecisao = { ok: true; registo: number } | { ok: false; erro: string };

/** As recusas do banco que a equipe precisa de ler como frase (o resto é "tente de novo"). */
function erroDaDecisao(e: { code?: string; message?: string }): string {
  const m = e.message ?? "";
  if (e.code === "P0002") return "Este anúncio já não está à espera de revisão (outra pessoa pode tê-lo decidido).";
  if (/Documentação do imóvel ainda não aprovada/.test(m)) return "O documento do anúncio ainda não está aprovado: reveja-o em Documentos antes de aprovar.";
  if (/8 fotos/.test(m)) return "O anúncio tem menos de 8 fotos: devolva com o motivo.";
  if (/já não é um rascunho/.test(m)) return "O anúncio já não é um rascunho.";
  if (/autor de uma acção da equipe tem de ser admin/.test(m)) return "Sem permissão.";
  return "Não foi possível gravar a decisão agora. Nada mudou: tente de novo em instantes.";
}

export async function decidirRevisao(servico: SupabaseClient, e: Decisao): Promise<ResultadoDecisao> {
  const { data, error } = await servico.rpc("decidir_revisao_anuncio", {
    p_autor: e.autorId,
    p_property: e.propertyId,
    p_decisao: e.decisao,
    p_motivo: e.motivo ?? null,
  });
  if (error || data == null) {
    if (error) console.error("[decidirRevisao]", error.code, error.message);
    return { ok: false, erro: erroDaDecisao(error ?? {}) };
  }
  return { ok: true, registo: Number(data) };
}

export type RevisaoAberta = { id: number; property_id: string; owner_id: string; enviado_em: string };

/** A revisão à espera de um anúncio (null se não houver). */
export async function revisaoAEspera(servico: SupabaseClient, propertyId: string): Promise<RevisaoAberta | null> {
  const { data } = await servico
    .from("revisoes_anuncio")
    .select("id, property_id, owner_id, enviado_em")
    .eq("property_id", propertyId)
    .eq("estado", "aguardando")
    .maybeSingle();
  return (data as RevisaoAberta | null) ?? null;
}

export type ItemDaFila = RevisaoAberta & {
  titulo: string;
  cidade: string | null;
  bairro: string | null;
  dono: string;
  fotos: number;
  documento: string | null;
  nivel: string | null;
};

/** A fila da Central: as revisões à espera, da mais antiga para a mais nova, com o que a ficha mostra. */
export async function filaDeRevisao(servico: SupabaseClient): Promise<ItemDaFila[] | null> {
  const { data: revs, error } = await servico
    .from("revisoes_anuncio")
    .select("id, property_id, owner_id, enviado_em")
    .eq("estado", "aguardando")
    .order("enviado_em", { ascending: true })
    .limit(100);
  if (error || !revs) return null;
  const lista = revs as RevisaoAberta[];
  if (!lista.length) return [];
  const ids = lista.map((r) => r.property_id);
  const donos = [...new Set(lista.map((r) => r.owner_id))];
  const [imoveis, perfis, niveis] = await Promise.all([
    servico.from("properties").select("id, title, city, address, photo_count").in("id", ids),
    servico.from("profiles").select("id, full_name").in("id", donos),
    servico.from("imovel_nivel").select("property_id, nivel").in("property_id", ids),
  ]);
  if (imoveis.error || !imoveis.data) return null;
  const docs = await Promise.all(
    lista.map(async (r) => {
      const { data } = await servico.rpc("documento_vigente_status", { p_property: r.property_id, p_owner: r.owner_id });
      return [r.property_id, typeof data === "string" ? data : null] as const;
    })
  );
  const doc = new Map(docs);
  const imovel = new Map((imoveis.data as { id: string; title: string | null; city: string | null; address: string | null; photo_count: number | null }[]).map((p) => [p.id, p]));
  const nome = new Map(((perfis.data ?? []) as { id: string; full_name: string | null }[]).map((p) => [p.id, p.full_name?.trim() || "Proprietário"]));
  const nivel = new Map(((niveis.data ?? []) as { property_id: string; nivel: string | null }[]).map((n) => [n.property_id, n.nivel]));
  return lista.map((r) => {
    const p = imovel.get(r.property_id);
    return {
      ...r,
      titulo: p?.title?.trim() || "Anúncio sem título",
      cidade: p?.city ?? null,
      bairro: p?.address ?? null,
      dono: nome.get(r.owner_id) ?? "Proprietário",
      fotos: Number(p?.photo_count ?? 0),
      documento: doc.get(r.property_id) ?? null,
      nivel: nivel.get(r.property_id) ?? null,
    };
  });
}

export type UltimaRevisao = { estado: string; motivo: string | null };

/** A última revisão de cada anúncio do dono (lida com a sessão dele: a RLS só mostra as suas). */
export async function revisoesDoDono(sessao: SupabaseClient, ids: string[]): Promise<Record<string, UltimaRevisao>> {
  if (!ids.length) return {};
  const { data, error } = await sessao
    .from("revisoes_anuncio")
    .select("property_id, estado, motivo, id")
    .in("property_id", ids)
    .order("id", { ascending: false });
  if (error || !data) return {};
  const ultima: Record<string, UltimaRevisao> = {};
  for (const r of data as { property_id: string; estado: string; motivo: string | null }[]) {
    if (!ultima[r.property_id]) ultima[r.property_id] = { estado: r.estado, motivo: r.motivo };
  }
  return ultima;
}
