import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { validarAcaoEquipe, type EntradaAcao, type LinhaGravada } from "./registo-acoes";

/**
 * Central, fatia 0: gravar e ler o registo de acções da equipe. Grava SÓ pela função registar_acao_equipe (0396), com a
 * chave de serviço; o banco confere de novo que o autor é admin e que o motivo está lá quando é exigido. As fatias 1 e 2
 * chamam registarAcaoEquipe na mesma acção que decide (aprovar, devolver, recusar, decidir, marcar urgente).
 */
export type ResultadoRegisto = { ok: true; id: number } | { ok: false; erro: "acao" | "alvo" | "motivo" | "banco" };

export async function registarAcaoEquipe(
  servico: SupabaseClient,
  e: EntradaAcao & { autorId: string; alvoId?: string | null }
): Promise<ResultadoRegisto> {
  const v = validarAcaoEquipe(e);
  if (!v.ok) return v;
  const { data, error } = await servico.rpc("registar_acao_equipe", {
    p_autor: e.autorId,
    p_acao: e.acao,
    p_alvo_tipo: e.alvoTipo,
    p_alvo_id: e.alvoId ?? null,
    p_alvo_rotulo: v.alvoRotulo,
    p_motivo: v.motivo,
  });
  if (error || data == null) return { ok: false, erro: "banco" };
  return { ok: true, id: Number(data) };
}

export const POR_PAGINA_REGISTO = 50;
export type LinhaDoBanco = LinhaGravada & { id: number };

/** As linhas da mais nova para a mais antiga; `antes` é o id da última linha da página anterior. Lê com a sessão do admin (RLS). */
export async function lerRegisto(sessao: SupabaseClient, antes: number | null): Promise<{ linhas: LinhaDoBanco[]; haMais: boolean } | null> {
  let q = sessao
    .from("registo_acoes_equipe")
    .select("id, criado_em, acao, alvo_rotulo, autor_nome, motivo")
    .order("id", { ascending: false })
    .limit(POR_PAGINA_REGISTO + 1);
  if (antes != null) q = q.lt("id", antes);
  const { data, error } = await q;
  if (error || !data) return null;
  const linhas = (data as LinhaDoBanco[]).slice(0, POR_PAGINA_REGISTO);
  return { linhas, haMais: data.length > POR_PAGINA_REGISTO };
}
