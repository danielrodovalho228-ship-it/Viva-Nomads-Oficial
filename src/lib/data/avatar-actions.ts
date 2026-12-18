"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { AVATARS_BUCKET, createAdminClient } from "@/lib/supabase/admin";
import { avatarPath, ehAvatarDoUsuario } from "@/lib/avatar-image";
import { podeVerAvatar } from "@/lib/avatar";
import {
  signAvatarPath,
  relacaoAceitaEntreServidor,
  getAvatarPath,
} from "@/lib/data/avatar-url";

type UrlResult = { url: string | null };

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Persiste o caminho da foto (após o upload no client) no perfil do próprio
 * usuário. Só aceita o caminho canônico DELE (`<uid>/avatar.webp`) e grava pelo
 * servidor — avatar_url saiu do grant de coluna (0062). No-op em demo.
 * FOTO-PERFIL-B (E13): nada do navegador é confiado — o arquivo tem de existir na pasta da pessoa, e o avatar e a
 * linha 'em_revisao' da fila são gravados na MESMA transação (foto_perfil_enviada, 0244). A foto já aparece.
 */
export async function setMyAvatarPath(path: string): Promise<{ ok: boolean }> {
  const supabase = await createClient();
  if (!supabase) return { ok: true };
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false };
  if (!ehAvatarDoUsuario(path, user.id)) return { ok: false };
  const admin = createAdminClient();
  if (!admin) return { ok: false };
  const { data: arquivos } = await admin.storage.from(AVATARS_BUCKET).list(user.id, { search: "avatar.webp", limit: 5 });
  if (!(arquivos ?? []).some((a) => a.name === "avatar.webp")) return { ok: false };
  const { error } = await admin.rpc("foto_perfil_enviada", { p_user: user.id, p_caminho: avatarPath(user.id) });
  if (error) return { ok: false };
  revalidatePath("/dashboard/conta");
  return { ok: true };
}

/** Remove a foto: apaga o arquivo e zera o caminho no perfil. */
export async function clearMyAvatar(): Promise<{ ok: boolean }> {
  const supabase = await createClient();
  if (!supabase) return { ok: true };
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false };

  // Achado 98: sem saber qual é o arquivo (ou sem conseguir apagá-lo), não zera o perfil — nada de foto órfã no Storage.
  const path = await getAvatarPath(user.id).catch(() => "falhou" as const);
  if (path === "falhou") return { ok: false };
  if (path) {
    const { error } = await supabase.storage.from(AVATARS_BUCKET).remove([path]);
    if (error) return { ok: false };
  }
  await (createAdminClient() ?? supabase)
    .from("profiles")
    .update({ avatar_url: null, avatar_atualizado_em: new Date().toISOString() })
    .eq("id", user.id);
  // Sem foto, não há o que revisar: a revisão aberta sai da fila (as já decididas ficam no histórico).
  await createAdminClient()?.from("fotos_perfil_revisao").delete().eq("user_id", user.id).eq("status", "em_revisao");
  revalidatePath("/dashboard/conta");
  return { ok: true };
}

/** URL assinada da MINHA própria foto (para o painel/topo). null se não há. */
export async function getMyAvatarUrl(): Promise<UrlResult> {
  const supabase = await createClient();
  if (!supabase) return { url: null };
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { url: null };
  // O dono lê o próprio arquivo pela RLS — mas assinamos via admin para não
  // depender de a policy de leitura estar exatamente assim; é a MINHA foto.
  const path = await getAvatarPath(user.id).catch(() => null); // fail-closed: iniciais
  return { url: await signAvatarPath(path, user.id) };
}

/** Quem está a ver: o usuário da sessão e se é admin (perguntado UMA vez, também para uma lista inteira). */
type QuemVe = { id: string; admin: boolean };
type Cliente = NonNullable<Awaited<ReturnType<typeof createClient>>>;

async function quemVe(supabase: Cliente, viewerId: string): Promise<QuemVe> {
  if (!viewerId) return { id: "", admin: false };
  const { data: isAdm } = await supabase.rpc("is_admin");
  return { id: viewerId, admin: isAdm === true };
}

/**
 * A regra da foto de OUTRA pessoa, aplicando `podeVerAvatar`:
 *  - proprietário (dono do imóvel em contexto): foto PÚBLICA;
 *  - inquilino: só com relação ACEITA entre nós (contrato ou pedido aceito);
 *  - eu mesmo / admin: sempre.
 * FAIL-CLOSED: sem direito, sem service role, ou erro → null (iniciais).
 */
async function urlDoAvatar(supabase: Cliente, quem: QuemVe, targetId: string, propertyId?: string): Promise<string | null> {
  if (!targetId || !UUID_RE.test(targetId)) return null;
  const targetPath = await getAvatarPath(targetId).catch(() => null); // fail-closed: iniciais
  if (!targetPath) return null;

  // Eu mesmo.
  if (quem.id && quem.id === targetId) return signAvatarPath(targetPath, targetId);

  // O alvo é o PROPRIETÁRIO do imóvel em contexto? → foto pública.
  let targetPapel: "owner" | "tenant" = "tenant";
  if (propertyId && UUID_RE.test(propertyId)) {
    const { data: prop } = await supabase
      .from("properties")
      .select("owner_id")
      .eq("id", propertyId)
      .maybeSingle();
    if (prop?.owner_id === targetId) targetPapel = "owner";
  }

  // Estado da relação (só importa para inquilino): checado no servidor.
  let estadoRelacao: string | undefined;
  if (targetPapel === "tenant" && quem.id) {
    const aceita = await relacaoAceitaEntreServidor(quem.id, targetId);
    estadoRelacao = aceita ? "aceito" : undefined;
  }

  const pode = podeVerAvatar({
    viewerId: quem.id || "anon",
    targetId,
    targetPapel,
    viewerIsAdmin: quem.admin,
    estadoRelacao,
  });
  if (!pode) return null;

  return signAvatarPath(targetPath, targetId);
}

/** URL assinada da foto de OUTRA pessoa (uma só). A regra está em urlDoAvatar. */
export async function getAvatarUrl(params: {
  targetId: string;
  /** Imóvel do contexto: se o alvo é o dono dele, a foto é pública. */
  propertyId?: string;
}): Promise<UrlResult> {
  const { targetId, propertyId } = params;
  if (!targetId || !UUID_RE.test(targetId)) return { url: null };

  const supabase = await createClient();
  if (!supabase) return { url: null };
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const quem = await quemVe(supabase, user?.id ?? "");
  return { url: await urlDoAvatar(supabase, quem, targetId, propertyId) };
}

/** Teto de fotos por lista: a lista de conversas de uma pessoa; acima disso, o resto fica nas iniciais. */
const MAX_FOTOS_DA_LISTA = 200;

/**
 * §28/§29 — as fotos da lista de conversas numa ação só (chave → URL ou null). As ações do servidor andam em fila, uma
 * de cada vez por cliente: uma ação por conversa eram N idas e voltas seguidas. Aqui a sessão é confirmada uma vez, o
 * admin é perguntado uma vez, e cada foto segue a mesma regra (urlDoAvatar), em paralelo. Foto que falha → null.
 */
export async function fotosDasConversas(
  itens: { chave: string; targetId: string; propertyId?: string }[],
): Promise<Record<string, string | null>> {
  const lista = (Array.isArray(itens) ? itens : []).slice(0, MAX_FOTOS_DA_LISTA);
  if (lista.length === 0) return {};
  const supabase = await createClient();
  if (!supabase) return {};
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const quem = await quemVe(supabase, user?.id ?? "");
  const pares = await Promise.all(
    lista.map(async (i) => [String(i.chave), await urlDoAvatar(supabase, quem, i.targetId, i.propertyId).catch(() => null)] as const),
  );
  return Object.fromEntries(pares);
}
