import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { STATUS_ESTADIA_CONCLUIDA, somarEstadias, type NumerosDeConfianca, type PapelDosNumeros } from "@/lib/perfil/numeros-de-confianca";
import { tipoDaConferencia, type FatosDosSelos } from "@/lib/perfil/selos-explicados";
import { estadoDocumentos } from "@/lib/documento/vigente";

/*
  E1498/E1499 — as leituras do servidor dos números de confiança e das datas dos selos. FONTES ÚNICAS:
   • estadias e dias: contratos no estado "concluido" (o final da E1419), pelo morador (tenant_id) ou pelo dono do imóvel;
   • telefone: telefone_verificacao.verificado_em (o mesmo fato do selo, 0150);
   • LinkedIn: confianca_linkedin.conectado_em, dentro da validade (o mesmo fato do selo, 63-B);
   • e-mail: auth.users.email_confirmed_at; vínculo: vinculo_profissional.confirmado_em (prova ao vivo de 16/12);
   • documento do imóvel: o VIGENTE de qualification_checklists (estadoDocumentos), aprovado, com a data da conferência
     (document_reviewed_at) e o tipo lido (tipoDaConferencia).
  Falha de leitura → null / sem a data: nenhum número inventado e nenhum selo sem a fonte que o prova.
*/
type Admin = SupabaseClient;

/** Os números de cada conta (Map por id), ou null se a leitura falhou. Sem contrato concluído → {0, 0}. */
export async function numerosDeConfianca(admin: Admin, ids: readonly string[], papel: PapelDosNumeros): Promise<Map<string, NumerosDeConfianca> | null> {
  const lista = [...new Set(ids.filter(Boolean))];
  const out = new Map<string, NumerosDeConfianca>(lista.map((id) => [id, { estadias: 0, dias: 0 }]));
  if (lista.length === 0) return out;
  try {
    if (papel === "morador") {
      const { data, error } = await admin.from("contratos").select("tenant_id, status, prazo_total_dias").in("tenant_id", lista).eq("status", STATUS_ESTADIA_CONCLUIDA);
      if (error) return null;
      const por = new Map<string, { status: string | null; prazo_total_dias: number | string | null }[]>();
      for (const r of (data ?? []) as { tenant_id: string; status: string | null; prazo_total_dias: number | string | null }[]) por.set(r.tenant_id, [...(por.get(r.tenant_id) ?? []), r]);
      for (const [id, linhas] of por) out.set(id, somarEstadias(linhas));
      return out;
    }
    const { data, error } = await admin
      .from("contratos")
      .select("status, prazo_total_dias, properties!inner(owner_id)")
      .in("properties.owner_id", lista)
      .eq("status", STATUS_ESTADIA_CONCLUIDA);
    if (error) return null;
    const por = new Map<string, { status: string | null; prazo_total_dias: number | string | null }[]>();
    for (const r of (data ?? []) as unknown as { status: string | null; prazo_total_dias: number | string | null; properties: { owner_id: string } | { owner_id: string }[] | null }[]) {
      const p = Array.isArray(r.properties) ? r.properties[0] : r.properties;
      if (!p?.owner_id) continue;
      por.set(p.owner_id, [...(por.get(p.owner_id) ?? []), r]);
    }
    for (const [id, linhas] of por) out.set(id, somarEstadias(linhas));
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
  const [fones, linkedin, vinculos] = await Promise.all([
    admin.from("telefone_verificacao").select("user_id, verificado_em").in("user_id", lista).not("verificado_em", "is", null),
    admin.from("confianca_linkedin").select("user_id, conectado_em").in("user_id", lista).gt("valido_ate", new Date().toISOString()),
    admin.from("vinculo_profissional").select("user_id, confirmado_em").in("user_id", lista).not("confirmado_em", "is", null),
  ]).catch(() => [{ data: null, error: true }, { data: null, error: true }, { data: null, error: true }] as const);
  // Prova ao vivo de 16/12: a data do e-mail confirmado (auth.users.email_confirmed_at), para a frase do selo do e-mail.
  // Falha de uma conta → sem a data (o selo do e-mail dela não aparece), nunca a frase sem a fonte.
  const emails = await Promise.all(
    lista.map((id) =>
      admin.auth.admin
        .getUserById(id)
        .then((r) => [id, r.error ? null : (r.data.user?.email_confirmed_at ?? null)] as const)
        .catch(() => [id, null] as const),
    ),
  );
  for (const [id, em] of emails) if (em) out.set(id, { ...out.get(id), emailConfirmadoEm: em });
  if (!vinculos.error)
    for (const r of (vinculos.data ?? []) as { user_id: string; confirmado_em: string | null }[]) out.set(r.user_id, { ...out.get(r.user_id), vinculoConfirmadoEm: r.confirmado_em });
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
