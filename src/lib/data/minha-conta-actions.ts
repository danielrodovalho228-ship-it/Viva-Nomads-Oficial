"use server";

import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { signAvatarPath } from "@/lib/data/avatar-url";
import { estadoIdentidade, situacaoIdentidadeDoServidor } from "@/lib/identidade/estado-servidor";
import { getTelefoneEstado } from "@/lib/data/telefone-actions";
import { meuLinkedin, type MeuLinkedin } from "@/lib/linkedin/actions";
import type { EstadoIdentidade } from "@/lib/identidade/estado";
import type { SituacaoIdentidade } from "@/lib/identidade/situacao";
import { linhaIdentidadeDoTopo, naVivaDesde, type LinhaIdentidade } from "@/lib/conta/minha-conta";

export interface TopoDaMinhaConta {
  nome: string;
  fotoUrl: string | null;
  desde: string | null;
  identidade: LinhaIdentidade | null;
}

/**
 * Minha conta F1 (tela 1): o cartão de quem é, no topo da conta — nome, foto, "Na Viva desde" e a linha da identidade
 * (fonte única). A leitura da identidade que falhou deixa a linha de fora (nunca vira "por confirmar").
 */
export async function topoDaMinhaConta(): Promise<TopoDaMinhaConta | null> {
  const supabase = await createClient();
  if (!supabase) return null;
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;
  const admin = createAdminClient();
  const [{ data, error }, identidade] = await Promise.all([
    supabase.from("profiles").select("full_name, avatar_url, created_at").eq("id", user.id).maybeSingle(),
    admin ? estadoIdentidade(admin, user.id).catch(() => null) : Promise.resolve(null),
  ]);
  if (error) return null;
  const p = (data ?? {}) as { full_name?: string | null; avatar_url?: string | null; created_at?: string | null };
  return {
    nome: (p.full_name ?? "").trim() || "Você",
    fotoUrl: await signAvatarPath(p.avatar_url ?? null, user.id).catch(() => null),
    desde: naVivaDesde(p.created_at ?? user.created_at ?? null),
    identidade: linhaIdentidadeDoTopo(identidade),
  };
}

export interface IdentidadeEConfianca {
  estado: EstadoIdentidade | null;
  situacao: SituacaoIdentidade | null;
  email: string;
  emailVerificado: boolean;
  telefone: string;
  /** null = a leitura do celular falhou (não se afirma nada). */
  telefoneVerificado: boolean | null;
  linkedin: MeuLinkedin | null;
}

/**
 * Minha conta F2 (telas 3 e 10 a 13): as duas fontes únicas da identidade (o estado e a situação do envio), os
 * contactos e o LinkedIn. Cada leitura que falha fica null: a tela diz que não leu, nunca inventa um estado.
 */
export async function identidadeEConfianca(): Promise<IdentidadeEConfianca | null> {
  const supabase = await createClient();
  if (!supabase) return null;
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;
  const admin = createAdminClient();
  const [estado, situacao, telefone, perfil, linkedin] = await Promise.all([
    admin ? estadoIdentidade(admin, user.id).catch(() => null) : Promise.resolve(null),
    admin ? situacaoIdentidadeDoServidor(admin, user.id).catch(() => null) : Promise.resolve(null),
    getTelefoneEstado().catch(() => null),
    supabase.from("profiles").select("phone").eq("id", user.id).maybeSingle(),
    meuLinkedin().catch(() => null),
  ]);
  return {
    estado,
    situacao,
    email: user.email ?? "",
    emailVerificado: Boolean(user.email_confirmed_at),
    telefone: ((perfil.data as { phone?: string | null } | null)?.phone ?? "").trim(),
    telefoneVerificado: telefone ? telefone.verificado : null,
    linkedin,
  };
}
