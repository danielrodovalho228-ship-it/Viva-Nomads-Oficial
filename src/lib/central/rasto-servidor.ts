import "server-only";
/*
  Central da equipe, fatia 4e — as leituras e o registo do rasto. Ver também é um acto: o caso só se lê depois de a
  consulta (ou a exportação) ficar no registo de acções (0396/0405); se o registo falhar, o caso não abre. Só tabelas do
  contrato e o próprio registo — nunca as conversas privadas entre morador e proprietário (cerca 2).
*/
import type { createAdminClient } from "@/lib/supabase/admin";
import type { AcaoDoCaso, AcertoDoCaso, ContratoDoCaso, PagamentoDoCaso, VistoriaDoCaso } from "./rasto-central";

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
};

/** O caso inteiro de um contrato. Qualquer leitura que falha lança (o rasto nunca sai incompleto em silêncio). */
export async function lerCaso(admin: Admin, contratoId: string): Promise<CasoLido | null> {
  const [c, p, v, a, r] = await Promise.all([
    admin.from("contratos").select("id, created_at, assinado_proprietario_em, assinado_inquilino_em, encerrado_em").eq("id", contratoId).maybeSingle(),
    admin.from("pagamentos_bloco").select("tipo, valor, forma, created_at, confirmado_em, anulado_em").eq("contrato_id", contratoId).limit(500),
    admin.from("vistorias").select("tipo, selada_em").eq("contrato_id", contratoId).limit(50),
    admin.from("caucao_acertos").select("valor_devolvido, created_at, confirmado_em, status").eq("contrato_id", contratoId).limit(50),
    admin.from("registo_acoes_equipe").select("acao, autor_nome, motivo, criado_em").eq("alvo_tipo", "contrato").eq("alvo_id", contratoId).order("criado_em", { ascending: true }).limit(500),
  ]);
  if (c.error || p.error || v.error || a.error || r.error) throw new Error("Não foi possível ler o caso.");
  if (!c.data) return null;
  return {
    contrato: c.data as ContratoDoCaso,
    pagamentos: (p.data ?? []) as PagamentoDoCaso[],
    vistorias: (v.data ?? []) as VistoriaDoCaso[],
    acertos: (a.data ?? []) as AcertoDoCaso[],
    acoes: (r.data ?? []) as AcaoDoCaso[],
  };
}
