"use server";

import { createClient } from "@/lib/supabase/server";
import { fatosDaConta } from "@/lib/data/ativacao";
import { getPerfilProprietario } from "@/lib/data/perfil-proprietario";
import { signAvatarPath } from "@/lib/data/avatar-url";
import { papeisDaConta, type PapelDaConta } from "@/lib/onboarding/ativacao";
import { nomeCurto, selosReais } from "@/lib/perfil/perfil-publico";
import { fatosDosSelos, numerosDeConfianca } from "@/lib/data/confianca-do-perfil";
import type { NumerosDeConfianca } from "@/lib/perfil/numeros-de-confianca";
import type { FatosDosSelos } from "@/lib/perfil/selos-explicados";
import { getReputacao } from "@/lib/data/avaliacoes-actions";
import { linkedinConectados } from "@/lib/linkedin/servidor";
import { vinculosConfirmados } from "@/lib/vinculo/servidor";
import { createAdminClient } from "@/lib/supabase/admin";
import { estadoIdentidade } from "@/lib/identidade/estado-servidor";
import { degrausPerfil, type Degrau } from "@/lib/onboarding/degraus";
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
  /** E1498: estadias e dias dos contratos concluídos (fonte única); null = a leitura falhou (nenhum número). */
  numeros?: NumerosDeConfianca | null;
  /** E1498: imóveis ativos da vitrine pública (só de quem anuncia). */
  imoveisAtivos?: number | null;
  /** E1499: as datas que provam os selos (para a frase de cada um). */
  fatosSelos?: FatosDosSelos;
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
      numeros: dono.numeros,
      imoveisAtivos: dono.imoveisAtivos,
      fatosSelos: dono.fatosSelos,
    };
  }
  // Morador: o que o dono vê no cartão de quem pede (nome curto, foto, cidade, frase e idiomas).
  const { data, error } = await supabase.from("profiles").select("full_name, avatar_url, cidade, bio, idiomas, created_at").eq("id", user.id).maybeSingle();
  // Achado 110: a falha LANÇA — a tela avisa "Não foi possível ler seu perfil" (nunca um perfil "Você" vazio).
  if (error) throw new Error("Não foi possível ler o seu perfil.");
  const p = (data ?? {}) as { full_name?: string | null; avatar_url?: string | null; cidade?: string | null; bio?: string | null; idiomas?: string[] | null; created_at?: string | null };
  // E1498/E1499: o espelho mostra o que o proprietário vê no cartão da candidatura — os mesmos selos (selosReais, das
  // mesmas leituras do cartão), as mesmas avaliações (getReputacao) e os números das mesmas fontes.
  const [numeros, fatos, rep, fones, linkedin, vinculos] = admin
    ? await Promise.all([
        numerosDeConfianca(admin, [user.id], "morador").catch(() => null),
        fatosDosSelos(admin, [user.id]).catch(() => new Map<string, FatosDosSelos>()),
        getReputacao(user.id).catch(() => null),
        admin.rpc("telefones_verificados", { p_ids: [user.id] }),
        linkedinConectados([user.id], admin).catch(() => new Set<string>()),
        vinculosConfirmados([user.id], admin).catch(() => new Map<string, string>()),
      ])
    : [null, new Map<string, FatosDosSelos>(), null, { data: null, error: true }, new Set<string>(), new Map<string, string>()];
  const telefoneVerificado = !fones.error && ((fones.data ?? []) as { verificado: boolean }[]).some((f) => f.verificado);
  return {
    nome: nomeCurto(p.full_name) ?? "Você",
    fotoUrl: await signAvatarPath(p.avatar_url ?? null, user.id).catch(() => null),
    cidade: p.cidade ?? null,
    bio: p.bio ?? null,
    idiomas: p.idiomas ?? [],
    desde: p.created_at ?? null,
    selos: selosReais({ emailConfirmado: !!user.email_confirmed_at, telefoneVerificado, linkedinConectado: linkedin.has(user.id), vinculoDominio: vinculos.get(user.id) ?? null }),
    avaliacoes: rep ?? { media: 0, n: 0 },
    resposta: null,
    ehDono: false,
    href: null,
    numeros: numeros?.get(user.id) ?? null,
    imoveisAtivos: null,
    fatosSelos: fatos.get(user.id) ?? {},
  };
}

/** Os 4 degraus do perfil (Prompt 43): e-mail, nome e foto, telefone e identidade, com o estado de cada um. */
export async function meusDegraus(): Promise<Degrau[] | null> {
  const supabase = await createClient();
  if (!supabase) return null;
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;
  // Achado 61: a falha de leitura LANÇA — antes nome, foto e telefone apareciam "pendentes" e a pessoa refazia.
  const { data, error } = await supabase.from("profiles").select("full_name, avatar_url, phone").eq("id", user.id).maybeSingle();
  if (error) throw new Error("Não foi possível ler seu perfil agora.");
  const p = (data ?? {}) as { full_name?: string | null; avatar_url?: string | null; phone?: string | null };
  const admin = createAdminClient();
  const identidade = admin ? await estadoIdentidade(admin, user.id).catch(() => null) : null;
  return degrausPerfil({
    emailConfirmado: !!user.email_confirmed_at,
    temNome: !!p.full_name?.trim(),
    temFoto: !!p.avatar_url,
    temTelefone: !!p.phone?.trim(),
    identidadeConfirmada: identidade?.estado === "confirmada",
  });
}
