import "server-only";
/*
  Central da equipe, fatia 4e — as leituras e o registo do rasto. Ver também é um acto: o caso só se lê depois de a
  consulta (ou a exportação) ficar no registo de acções (0396/0405); se o registo falhar, o caso não abre. Só tabelas do
  contrato e o próprio registo — nunca as conversas privadas entre morador e proprietário (cerca 2).
*/
import type { createAdminClient } from "@/lib/supabase/admin";
import { LIMITE_DO_CASO, type AcaoDoCaso, type AcertoDoCaso, type ContratoDoCaso, type CorteDoCaso, type PagamentoDoCaso, type VistoriaDoCaso } from "./rasto-central";

type Admin = NonNullable<ReturnType<typeof createAdminClient>>;

/** O id do contrato, pelo id ou pelo número público (o registo de documentos da 0201 guarda os dois). null: não há. */
export async function resolverContrato(admin: Admin, busca: { id: string } | { ref: string }): Promise<string | null> {
  if ("id" in busca) {
    const { data, error } = await admin.from("contratos").select("id").eq("id", busca.id).maybeSingle();
    if (error) throw new Error("Não foi possível procurar o contrato.");
    return (data as { id: string } | null)?.id ?? null;
  }
  const { data, error } = await admin.from("documentos_registro").select("ref_id").eq("prefixo", "VN-CT").eq("numero", busca.ref).eq("ref_tabela", "contratos").limit(2);
  if (error) throw new Error("Não foi possível procurar o contrato.");
  const ids = [...new Set(((data ?? []) as { ref_id: string }[]).map((r) => r.ref_id))];
  return ids.length === 1 ? ids[0] : null;
}

/** Escreve no registo que a equipe abriu (ou exportou) o caso. Lança se o registo falhar: aí o caso não abre. */
export async function registarNoRasto(admin: Admin, autor: string, acao: "caso_consultado" | "caso_exportado", contratoId: string, ref: string): Promise<void> {
  const { error } = await admin.rpc("registar_acao_equipe", { p_autor: autor, p_acao: acao, p_alvo_tipo: "contrato", p_alvo_id: contratoId, p_alvo_rotulo: ref, p_motivo: null });
  if (error) throw new Error("Não foi possível registar a consulta.");
}

export type CasoLido = {
  contrato: ContratoDoCaso;
  pagamentos: PagamentoDoCaso[];
  vistorias: VistoriaDoCaso[];
  acertos: AcertoDoCaso[];
  acoes: AcaoDoCaso[];
  /** Cada parte do caso com o total que há e as entradas lidas: quando não cabe, a tela e o ficheiro dizem-no. */
  cortes: CorteDoCaso[];
};

/**
 * O caso inteiro de um contrato. Qualquer leitura que falha lança. Cada parte lê as LIMITE_DO_CASO entradas mais recentes
 * e conta o total: se não couber, o corte vem em `cortes` (o rasto nunca sai incompleto em silêncio, Pista 3 #4658).
 */
export async function lerCaso(admin: Admin, contratoId: string): Promise<CasoLido | null> {
  const recentes = { ascending: false } as const;
  const [c, p, v, a, r] = await Promise.all([
    admin.from("contratos").select("id, created_at, assinado_proprietario_em, assinado_inquilino_em, encerrado_em").eq("id", contratoId).maybeSingle(),
    admin.from("pagamentos_bloco").select("tipo, valor, forma, created_at, confirmado_em, anulado_em", { count: "exact" }).eq("contrato_id", contratoId).order("created_at", recentes).limit(LIMITE_DO_CASO),
    admin.from("vistorias").select("tipo, selada_em", { count: "exact" }).eq("contrato_id", contratoId).order("selada_em", recentes).limit(LIMITE_DO_CASO),
    admin.from("caucao_acertos").select("valor_devolvido, created_at, confirmado_em, status", { count: "exact" }).eq("contrato_id", contratoId).order("created_at", recentes).limit(LIMITE_DO_CASO),
    admin.from("registo_acoes_equipe").select("acao, autor_nome, motivo, criado_em", { count: "exact" }).eq("alvo_tipo", "contrato").eq("alvo_id", contratoId).order("criado_em", recentes).limit(LIMITE_DO_CASO),
  ]);
  if (c.error || p.error || v.error || a.error || r.error) throw new Error("Não foi possível ler o caso.");
  if (!c.data) return null;
  const corte = (o_que: string, q: { data: unknown[] | null; count: number | null }): CorteDoCaso => {
    const mostrados = (q.data ?? []).length;
    return { o_que, total: Math.max(q.count ?? mostrados, mostrados), mostrados };
  };
  // Lidas da mais nova para a mais antiga (para o corte deixar as recentes); a linha do tempo volta a ordenar.
  const doTempo = <T,>(q: { data: unknown[] | null }) => ((q.data ?? []) as T[]).slice().reverse();
  return {
    contrato: c.data as ContratoDoCaso,
    pagamentos: doTempo<PagamentoDoCaso>(p),
    vistorias: doTempo<VistoriaDoCaso>(v),
    acertos: doTempo<AcertoDoCaso>(a),
    acoes: doTempo<AcaoDoCaso>(r),
    cortes: [corte("pagamentos", p), corte("vistorias", v), corte("devoluções da caução", a), corte("registo da equipe", r)],
  };
}
