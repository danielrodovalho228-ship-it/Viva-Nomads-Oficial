import "server-only";
/*
  Central da equipe, fatia 4d — as leituras de "Dinheiro e documentos". Só lê. Uma leitura que falha lança (a tela mostra
  que não leu), nunca um zero que não é verdade. As contas de teste e as da equipe saem em dinheiro-central (cerca 3).
*/
import type { createAdminClient } from "@/lib/supabase/admin";
import { numeroPublicoContrato } from "@/lib/contrato-ref";
import { saidaDoContrato } from "@/lib/caucao/prazos";
import { instanteBRT } from "@/lib/datas-brasilia";
import { contratoFora, type CaucaoDoContrato } from "./dinheiro-central";

type Admin = NonNullable<ReturnType<typeof createAdminClient>>;

/** Os estados do acerto que fecham a devolução (a mesma lista da ação da devolução, sem o "aguardando"). */
export const ACERTOS_QUE_DEVOLVEM = ["devolvida_integral", "desconto_confirmado"] as const;

type ContratoLido = { id: string; tenant_id: string | null; encerrado_em: string | null; properties: { owner_id: string | null } | null; contrato_blocos: { fim: string }[] | null };

async function contratos(admin: Admin, ids: string[]): Promise<Map<string, ContratoLido>> {
  if (!ids.length) return new Map();
  const { data, error } = await admin.from("contratos").select("id, tenant_id, encerrado_em, properties(owner_id), contrato_blocos(fim)").in("id", ids);
  if (error) throw new Error("Não foi possível ler os contratos.");
  return new Map(((data ?? []) as unknown as ContratoLido[]).map((c) => [c.id, c]));
}

/** As cauções recebidas (confirmadas pelo morador, não anuladas), por contrato, com a saída e se já foram devolvidas. */
export async function lerCaucoesRecebidas(admin: Admin): Promise<CaucaoDoContrato[]> {
  const { data, error } = await admin
    .from("pagamentos_bloco")
    .select("contrato_id, valor")
    .eq("tipo", "caucao")
    .eq("confirmado_pelo_inquilino", true)
    .is("anulado_em", null)
    .limit(5000);
  if (error) throw new Error("Não foi possível ler as cauções.");
  const porContrato = new Map<string, number>();
  for (const p of (data ?? []) as { contrato_id: string; valor: number | string }[]) porContrato.set(p.contrato_id, (porContrato.get(p.contrato_id) ?? 0) + Number(p.valor));
  const ids = [...porContrato.keys()];
  if (!ids.length) return [];
  const [ctrs, acertos, prazos] = await Promise.all([
    contratos(admin, ids),
    admin.from("caucao_acertos").select("contrato_id").in("contrato_id", ids).in("status", [...ACERTOS_QUE_DEVOLVEM]),
    admin.from("caucao_prazos").select("contrato_id").in("contrato_id", ids).not("devolvida_em", "is", null),
  ]);
  if (acertos.error || prazos.error) throw new Error("Não foi possível ler as devoluções.");
  const devolvidas = new Set([...((acertos.data ?? []) as { contrato_id: string }[]), ...((prazos.data ?? []) as { contrato_id: string }[])].map((r) => r.contrato_id));
  return ids.map((id) => {
    const c = ctrs.get(id);
    return {
      contratoId: id,
      ref: numeroPublicoContrato(id),
      contas: [c?.tenant_id, c?.properties?.owner_id],
      valor: Math.round((porContrato.get(id) ?? 0) * 100) / 100,
      saida: c ? saidaDoContrato((c.contrato_blocos ?? []).map((b) => b.fim), c.encerrado_em) : null,
      devolvida: devolvidas.has(id),
    };
  });
}

/** Os pagamentos que o morador confirmou hoje (Brasília), não anulados, sem as contas de teste e as da equipe. */
export async function contarPagamentosDeHoje(admin: Admin, fora: ReadonlySet<string>, hoje: string): Promise<number> {
  const inicio = instanteBRT(hoje);
  if (!inicio) throw new Error("Dia inválido.");
  const { data, error } = await admin
    .from("pagamentos_bloco")
    .select("contrato_id")
    .eq("confirmado_pelo_inquilino", true)
    .is("anulado_em", null)
    .gte("confirmado_em", inicio.toISOString())
    .limit(2000);
  if (error) throw new Error("Não foi possível ler os pagamentos de hoje.");
  const linhas = (data ?? []) as { contrato_id: string }[];
  const ctrs = await contratos(admin, [...new Set(linhas.map((l) => l.contrato_id))]);
  return linhas.filter((l) => {
    const c = ctrs.get(l.contrato_id);
    return !contratoFora([c?.tenant_id, c?.properties?.owner_id], fora);
  }).length;
}
