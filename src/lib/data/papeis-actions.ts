"use server";

import { createClient } from "@/lib/supabase/server";
import { fatosDaConta } from "@/lib/data/ativacao";
import { getPerfilProprietario } from "@/lib/data/perfil-proprietario";
import { signAvatarPath } from "@/lib/data/avatar-url";
import { papeisDaConta, type PapelDaConta } from "@/lib/onboarding/ativacao";
import { nomeCurto } from "@/lib/perfil/perfil-publico";
import { createAdminClient } from "@/lib/supabase/admin";
import { degrausPorPapel, type BlocoDegraus } from "@/lib/onboarding/degraus-papel";
import type { PerfilDocumento } from "@/lib/documento-pessoa";
import { meuLinkedin } from "@/lib/linkedin/actions";
import { papelDoPerfilPublico } from "@/lib/perfil/espelho-estado";

/** "Seus papéis" no Perfil (Prompt 43): derivados do que a conta tem — sem modo escolhido à mão. */
export async function meusPapeis(): Promise<PapelDaConta[] | null> {
  const fatos = await fatosDaConta(null).catch(() => null);
  return fatos ? papeisDaConta(fatos) : null;
}

/** O que os outros veem do seu perfil: só nome curto, foto, cidade, frase, idiomas, avaliações e selos. */
export interface MeuPerfilPublico {
  nome: string;
  fotoUrl: string | null;
  cidade: string | null;
  bio: string | null;
  idiomas: string[];
  desde: string | null;
  selos: string[];
  avaliacoes: { media: number; n: number };
  /** E55: tempo de resposta no chat (só para quem anuncia e com conversas suficientes). */
  resposta: { taxa: number; tempo: string } | null;
  /** E55: tem o papel de proprietário (a faixa do anúncio existe). */
  ehDono: boolean;
  /** Link da página pública, quando ela existe (quem anuncia). */
  href: string | null;
}

export async function meuPerfilPublico(): Promise<MeuPerfilPublico | null> {
  const supabase = await createClient();
  if (!supabase) return null;
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;
  // E799: ser dono é TER IMÓVEL (o mesmo fato da faixa pública). A falha de qualquer leitura é FALHA — nunca "morador":
  // antes, um tropeço passageiro na faixa virava o cartão de morador e a prévia oscilava entre carregamentos.
  const admin = createAdminClient();
  const { count, error: erroImoveis } = await (admin ?? supabase).from("properties").select("id", { count: "exact", head: true }).eq("owner_id", user.id);
  const temImovel = erroImoveis ? null : (count ?? 0) > 0;
  const dono = temImovel ? await getPerfilProprietario(user.id) : null;
  const papel = papelDoPerfilPublico(temImovel, !!dono);
  if (papel === "falha") throw new Error("Não foi possível ler o seu perfil.");
  if (papel === "dono" && dono) {
    return {
      nome: dono.nome,
      fotoUrl: dono.fotoUrl,
      cidade: dono.cidade,
      bio: dono.bio,
      idiomas: dono.idiomas,
      desde: dono.desde,
      selos: dono.selos,
      avaliacoes: dono.reputacao,
      resposta: dono.resposta,
      ehDono: true,
      href: `/proprietario/${user.id}`,
    };
  }
  // Morador: o que o dono vê no cartão de quem pede (nome curto, foto, cidade, frase e idiomas).
  const { data, error } = await supabase.from("profiles").select("full_name, avatar_url, cidade, bio, idiomas, created_at").eq("id", user.id).maybeSingle();
  // Achado 110: a falha LANÇA — a tela avisa "Não foi possível ler seu perfil" (nunca um perfil "Você" vazio).
  if (error) throw new Error("Não foi possível ler o seu perfil.");
  const p = (data ?? {}) as { full_name?: string | null; avatar_url?: string | null; cidade?: string | null; bio?: string | null; idiomas?: string[] | null; created_at?: string | null };
  return {
    nome: nomeCurto(p.full_name) ?? "Você",
    fotoUrl: await signAvatarPath(p.avatar_url ?? null, user.id).catch(() => null),
    cidade: p.cidade ?? null,
    bio: p.bio ?? null,
    idiomas: p.idiomas ?? [],
    desde: p.created_at ?? null,
    selos: user.email_confirmed_at ? ["E-mail confirmado"] : [],
    avaliacoes: { media: 0, n: 0 },
    resposta: null,
    ehDono: false,
    href: null,
  };
}

/**
 * E1486 peça 6: os degraus do perfil por papel (a conta, pedir para morar, publicar), da MESMA fonte das portas.
 * Achado 61: uma leitura falhada LANÇA — nunca os blocos como "falta" com a conta feita.
 */
export async function meusDegrausPorPapel(): Promise<BlocoDegraus[] | null> {
  const supabase = await createClient();
  if (!supabase) return null;
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;
  const { data, error } = await supabase
    .from("profiles")
    .select("full_name, avatar_url, phone, person_type, cpf, cnpj, company_name, cpf_representante")
    .eq("id", user.id)
    .maybeSingle();
  if (error) throw new Error("Não foi possível ler seu perfil agora.");
  const p = (data ?? {}) as PerfilDocumento & { full_name?: string | null; avatar_url?: string | null; phone?: string | null };
  const admin = createAdminClient();
  if (!admin) throw new Error("Não foi possível ler seu perfil agora.");
  const docs = await admin.from("documentos_inquilino").select("tipo").eq("tenant_id", user.id).is("arquivo_eliminado_em", null);
  if (docs.error) throw new Error("Não foi possível ler seus documentos agora.");
  const imoveis = await admin
    .from("qualification_checklists")
    .select("owner_id", { count: "exact", head: true })
    .eq("owner_id", user.id)
    .eq("document_status", "approved");
  if (imoveis.error) throw new Error("Não foi possível ler seus imóveis agora.");
  const linkedin = await meuLinkedin().catch(() => null);
  return degrausPorPapel({
    email: user.email ?? null,
    emailConfirmado: !!user.email_confirmed_at,
    nome: p.full_name ?? null,
    telefone: p.phone ?? null,
    temFoto: !!p.avatar_url,
    linkedin: linkedin?.ativo ? linkedin.conectado : null,
    documento: p,
    docsMorador: (docs.data ?? []).map((d) => d.tipo as string),
    imovelComDocumentoAprovado: (imoveis.count ?? 0) > 0,
  });
}
