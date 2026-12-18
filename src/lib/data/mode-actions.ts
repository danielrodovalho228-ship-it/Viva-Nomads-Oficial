"use server";

import { createClient } from "@/lib/supabase/server";
import { usuarioExigido } from "@/lib/supabase/usuario-da-leitura";
import type { ViewMode } from "@/lib/store";
import { maisRecente, modoDaIntencao, modoDaPrimeiraEntrada, modoGuardadoComPapel } from "@/lib/papel/modo-da-entrada";
import { contaNoPrimeiroAcesso } from "@/lib/papel/papel-ativo";

/**
 * Modo ativo (proprietário ⇄ inquilino) como PREFERÊNCIA DE PERFIL (B1).
 *
 * O seletor do topo grava aqui; o AuthProvider lê aqui no login. Assim a escolha
 * do mundo sobrevive a refresh, deep-link e nova aba — inclusive em outro
 * dispositivo. No-op fail-safe quando não há Supabase (build de demonstração):
 * o localStorage do zustand continua sendo a verdade local.
 */

/** Grava o modo preferido no perfil do próprio usuário. */
export async function setPreferredMode(mode: ViewMode): Promise<{ ok: boolean }> {
  if (mode !== "owner" && mode !== "tenant") return { ok: false };
  const supabase = await createClient();
  if (!supabase) return { ok: true }; // demo/preview: sem servidor, sem escrita
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false };
  // PAPEL-B: o modo é o papel ativo de morador/proprietário (fonte única: profiles.papel_ativo).
  const { error } = await supabase
    .from("profiles")
    .update({ preferred_mode: mode, papel_ativo: mode === "owner" ? "proprietario" : "morador" })
    .eq("id", user.id);
  return { ok: !error };
}

/**
 * Resolve o modo INICIAL da sessão NO SERVIDOR (reteste QA item 1). §44 (fecho do menu, regras 1 e 3), nesta ordem:
 *   (a) o modo guardado no perfil (`papel_ativo` morador/proprietário; sem ele, `preferred_mode`), se a conta tem o
 *       papel dele (regra 3). "Proprietário" guardado numa
 *       conta sem o papel (sem imóvel, nem papel de dono/admin) cai para Morador, com `caiu` — a casca avisa uma vez;
 *   (b) a equipe (admin) entra como proprietário, como antes;
 *   (c) primeira entrada (regra 1): a intenção do cadastro; se ela não decide, a atividade mais recente (o anúncio mais
 *       novo × o interesse ou pedido de moradia mais novo); sem nada disso, Morador;
 *   (d) conta no 1º acesso (sem intenção, sem papel e sem atividade) → null: a pergunta da intenção decide (ela é a
 *       intenção do cadastro da regra 1).
 * null em demo/preview (sem Supabase) — o cliente decide.
 */
export async function resolverModoInicial(): Promise<{ modo: ViewMode | null; caiu: boolean }> {
  const supabase = await createClient();
  if (!supabase) return { modo: null, caiu: false };
  const user = await usuarioExigido(supabase);
  if (!user) return { modo: null, caiu: false };

  const { data: profile, error: erroPerfil } = await supabase
    .from("profiles")
    .select("preferred_mode, role, intencao, papel_ativo")
    .eq("id", user.id)
    .maybeSingle();
  // E653: a falha de leitura LANÇA — "perfil sem papel" (conta nova → null) é outra coisa. Quem chama (a casca) marca o
  // modo como indisponível e o ModeInitializer relê, em vez de abandonar o papel salvo pelo padrão do navegador.
  if (erroPerfil) throw new Error("Não foi possível ler o modo agora.");
  const p = profile as { preferred_mode?: unknown; role?: unknown; intencao?: unknown; papel_ativo?: unknown } | null;
  const role = p?.role;
  const papelDeDonoPeloCadastro = role === "admin" || role === "owner";

  // O anúncio mais novo da conta (o papel de dono "de fato" e a atividade de dono da regra 1).
  const lerImovel = async () => {
    const { data, error } = await supabase.from("properties").select("created_at").eq("owner_id", user.id).order("created_at", { ascending: false }).limit(1);
    if (error) throw new Error("Não foi possível ler o modo agora.");
    return ((data ?? [])[0] as { created_at?: string } | undefined)?.created_at ?? null;
  };

  // (a) regra 3. O modo guardado: o papel ativo (fonte única, PAPEL-B) e, sem ele, o preferred_mode. O cliente
  // (auth-provider) aplica os dois tal como estão gravados; por isso a regra 1 só vale sem NENHUM deles.
  const pm = p?.papel_ativo === "proprietario" ? "owner" : p?.papel_ativo === "morador" ? "tenant" : p?.preferred_mode;
  if (pm === "tenant") return { modo: "tenant", caiu: false };
  if (pm === "owner") {
    const temPapelDono = papelDeDonoPeloCadastro || (await lerImovel()) != null;
    return modoGuardadoComPapel(pm, temPapelDono);
  }

  // (b) a equipe.
  if (role === "admin") return { modo: "owner", caiu: false };

  // (c) regra 1.
  const peloCadastro = modoDaIntencao(p?.intencao);
  if (peloCadastro) return { modo: peloCadastro, caiu: false };
  const [dono, interesse, pedido] = await Promise.all([
    lerImovel(),
    supabase.from("leads").select("created_at").eq("tenant_id", user.id).order("created_at", { ascending: false }).limit(1),
    supabase.from("pedidos_moradia").select("criado_em").eq("inquilino_id", user.id).order("criado_em", { ascending: false }).limit(1),
  ]);
  if (interesse.error || pedido.error) throw new Error("Não foi possível ler o modo agora.");
  const morador = maisRecente([
    ((interesse.data ?? [])[0] as { created_at?: string } | undefined)?.created_at,
    ((pedido.data ?? [])[0] as { criado_em?: string } | undefined)?.criado_em,
  ]);
  // (d) 1º acesso sem rasto nenhum: a pergunta da intenção decide.
  if (dono == null && morador == null && contaNoPrimeiroAcesso(p?.intencao, p?.papel_ativo)) return { modo: null, caiu: false };
  return { modo: modoDaPrimeiraEntrada({ intencao: p?.intencao, atividadeDono: dono, atividadeMorador: morador }), caiu: false };
}

/** O modo inicial (sem o aviso da regra 3), para quem só precisa do modo. */
export async function resolveInitialMode(): Promise<ViewMode | null> {
  return (await resolverModoInicial()).modo;
}
