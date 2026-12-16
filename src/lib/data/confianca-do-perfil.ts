import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { STATUS_ESTADIA_CONCLUIDA, somarEstadias, type NumerosDeConfianca, type PapelDosNumeros } from "@/lib/perfil/numeros-de-confianca";
import { tipoDaConferencia, type FatosDosSelos } from "@/lib/perfil/selos-explicados";
import { estadoDocumentos } from "@/lib/documento/vigente";

/*
  E1498/E1499 — as leituras do servidor dos números de confiança e das datas dos selos. FONTES ÚNICAS:
   • estadias e dias: contratos no estado "concluido" (o final da E1419), pelo morador (tenant_id) ou pelo dono do imóvel;
     os dias efetivamente morados: o período (contratos.periodo) cortado na entrega das chaves (conferencias, saída);
   • telefone: telefone_verificacao.verificado_em (o mesmo fato do selo, 0150);
   • LinkedIn: confianca_linkedin.conectado_em, dentro da validade (o mesmo fato do selo, 63-B);
   • documento do imóvel: o VIGENTE de qualification_checklists (estadoDocumentos), aprovado, com a data da conferência
     (document_reviewed_at) e o tipo lido (tipoDaConferencia).
  Falha de leitura → null / sem a data: nenhum número inventado e nenhum selo sem a fonte que o prova.
*/
type Admin = SupabaseClient;

type LinhaContrato = { id: string; status: string | null; prazo_total_dias: number | string | null; periodo: string | null };

/**
 * Decisão do coordenador (16/12): a data da entrega das chaves de cada contrato (a vistoria de saída, E1419), para os dias
 * efetivamente morados (diasMorados). Falha da leitura → null (a soma não se faz: nenhum número inventado).
 */
async function chavesDaSaida(admin: Admin, contratos: readonly string[]): Promise<Map<string, string> | null> {
  const out = new Map<string, string>();
  if (contratos.length === 0) return out;
  const { data, error } = await admin.from("conferencias").select("contrato_id, chaves_entregues_em").in("contrato_id", contratos).eq("tipo", "saida");
  if (error) return null;
  for (const r of (data ?? []) as { contrato_id: string; chaves_entregues_em: string | null }[]) if (r.chaves_entregues_em) out.set(r.contrato_id, r.chaves_entregues_em);
  return out;
}

/** Os números de cada conta (Map por id), ou null se a leitura falhou. Sem contrato concluído → {0, 0}. */
export async function numerosDeConfianca(admin: Admin, ids: readonly string[], papel: PapelDosNumeros): Promise<Map<string, NumerosDeConfianca> | null> {
  const lista = [...new Set(ids.filter(Boolean))];
  const out = new Map<string, NumerosDeConfianca>(lista.map((id) => [id, { estadias: 0, dias: 0 }]));
  if (lista.length === 0) return out;
  try {
    // As linhas de cada conta, pelo morador (tenant_id) ou pelo dono do imóvel; as duas pontas somam igual.
    const por = new Map<string, LinhaContrato[]>();
    if (papel === "morador") {
      const { data, error } = await admin.from("contratos").select("id, tenant_id, status, prazo_total_dias, periodo").in("tenant_id", lista).eq("status", STATUS_ESTADIA_CONCLUIDA);
      if (error) return null;
      for (const r of (data ?? []) as (LinhaContrato & { tenant_id: string })[]) por.set(r.tenant_id, [...(por.get(r.tenant_id) ?? []), r]);
    } else {
      const { data, error } = await admin
        .from("contratos")
        .select("id, status, prazo_total_dias, periodo, properties!inner(owner_id)")
        .in("properties.owner_id", lista)
        .eq("status", STATUS_ESTADIA_CONCLUIDA);
      if (error) return null;
      for (const r of (data ?? []) as unknown as (LinhaContrato & { properties: { owner_id: string } | { owner_id: string }[] | null })[]) {
        const p = Array.isArray(r.properties) ? r.properties[0] : r.properties;
        if (!p?.owner_id) continue;
        por.set(p.owner_id, [...(por.get(p.owner_id) ?? []), r]);
      }
    }
    const chaves = await chavesDaSaida(admin, [...por.values()].flat().map((r) => r.id));
    if (!chaves) return null;
    for (const [id, linhas] of por) out.set(id, somarEstadias(linhas.map((l) => ({ ...l, chaves_entregues_em: chaves.get(l.id) ?? null }))));
    return out;
  } catch {
    return null;
  }
}

/** As datas que provam os selos de cada conta. Falha de uma leitura → a data fica de fora (o selo não aparece). */
export async function fatosDosSelos(admin: Admin, ids: readonly string[]): Promise<Map<string, FatosDosSelos>> {
  const lista = [...new Set(ids.filter(Boolean))];
  const out = new Map<string, FatosDosSelos>(lista.map((id) => [id, {}]));
  if (lista.length === 0) return out;
  const [fones, linkedin] = await Promise.all([
    admin.from("telefone_verificacao").select("user_id, verificado_em").in("user_id", lista).not("verificado_em", "is", null),
    admin.from("confianca_linkedin").select("user_id, conectado_em").in("user_id", lista).gt("valido_ate", new Date().toISOString()),
  ]).catch(() => [{ data: null, error: true }, { data: null, error: true }] as const);
  if (!fones.error)
    for (const r of (fones.data ?? []) as { user_id: string; verificado_em: string | null }[]) out.set(r.user_id, { ...out.get(r.user_id), telefoneVerificadoEm: r.verificado_em });
  if (!linkedin.error)
    for (const r of (linkedin.data ?? []) as { user_id: string; conectado_em: string | null }[]) out.set(r.user_id, { ...out.get(r.user_id), linkedinConectadoEm: r.conectado_em });
  return out;
}

/** O documento VIGENTE aprovado do imóvel (tipo lido e data da conferência), ou null. */
export async function documentoConferidoDoImovel(admin: Admin, propertyId: string): Promise<FatosDosSelos["documentoImovel"]> {
  try {
    const { data, error } = await admin
      .from("qualification_checklists")
      .select("document_status, document_reviewed_at, conferencia, created_at")
      .eq("property_id", propertyId)
      .order("created_at", { ascending: false });
    if (error) return null;
    const v = estadoDocumentos((data ?? []) as { document_status: string | null; document_reviewed_at: string | null; conferencia: unknown }[]).vigente;
    if (!v?.document_reviewed_at) return null;
    return { tipo: tipoDaConferencia(v.conferencia), conferidoEm: v.document_reviewed_at };
  } catch {
    return null;
  }
}
