import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  STATUS_AVALIACAO_CONCLUIDA,
  STATUS_ESTADIA_CONCLUIDA,
  contarImoveisAvaliados,
  somarEstadias,
  type NumerosDeConfianca,
  type NumerosDoAvaliador,
  type PapelDosNumeros,
} from "@/lib/perfil/numeros-de-confianca";
import { notaConduta } from "@/lib/vistoria/regras";
import { tipoDaConferencia, type FatosDosSelos } from "@/lib/perfil/selos-explicados";
import { estadoDocumentos } from "@/lib/documento/vigente";

/*
  E1498/E1499 — as leituras do servidor dos números de confiança e das datas dos selos. FONTES ÚNICAS:
   • estadias e dias: contratos no estado "concluido" (o final da E1419), pelo morador (tenant_id) ou pelo dono do imóvel;
     os dias efetivamente morados: o período (contratos.periodo) cortado na entrega das chaves (conferencias, saída);
   • telefone: telefone_verificacao.verificado_em (o mesmo fato do selo, 0150);
   • LinkedIn: confianca_linkedin.conectado_em, dentro da validade (o mesmo fato do selo, 63-B);
   • e-mail: auth.users.email_confirmed_at; vínculo: vinculo_profissional.confirmado_em (prova ao vivo de 16/12);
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

/**
 * Decisão do coordenador (16/12): os números do avaliador (a conta → parceiros → avaliadores_credenciamento).
 *  • Trabalhos: os imóveis dos pedidos de avaliação (vistoria_pedidos) concluídos, com o laudo emitido
 *    (STATUS_AVALIACAO_CONCLUIDA), fora os de teste, cada imóvel uma vez, de TODOS os credenciamentos da conta.
 *    NÃO é a contagem da página pública (avaliadores_publicos, 0215: avaliacoes_feitas = os pedidos com o laudo
 *    emitido, um por pedido, só dos credenciamentos "ativo"/"em_teste"): o mesmo imóvel avaliado duas vezes, ou um
 *    credenciamento suspenso, dá números diferentes nas duas (DA-2 do #4839; alinhar é decisão do coordenador).
 *  • Nota: as notas que os PROPRIETÁRIOS deram ao avaliador e que já foram publicadas (vistoria_conduta, autor "dono",
 *    publicada_em; E679-B), com a média da página pública (notaConduta); a média só se mostra a partir de
 *    MINIMO_AVALIACOES_PARA_MEDIA notas (DA-2, pecaDasNotasDoAvaliador). LIMITE CONHECIDO: a ordem nomeia
 *    parceiro_avaliacoes, mas essa tabela é das notas dos pedidos de serviço (parceiro_pedidos), que não aceitam o pedido
 *    de avaliação (0215: "parceiro_pedidos não aceita" a categoria vistoria): nenhuma nota de proprietário a um avaliador
 *    pode estar lá. A que existe é a vistoria_conduta.
 *  • Tempo: a data da conta (profiles.created_at, a mesma do "Na Viva desde" do Perfil).
 * Falha de uma leitura → null (nada aparece: nenhum número inventado). Sem parceria ou sem credenciamento: zero trabalhos.
 */
export async function numerosDoAvaliador(admin: Admin, userId: string): Promise<NumerosDoAvaliador | null> {
  if (!userId) return null;
  try {
    const [parc, perfil] = await Promise.all([
      admin.from("parceiros").select("id").eq("user_id", userId),
      admin.from("profiles").select("created_at").eq("id", userId).maybeSingle(),
    ]);
    if (parc.error || perfil.error) return null;
    const desde = ((perfil.data ?? null) as { created_at: string | null } | null)?.created_at ?? null;
    const nada: NumerosDoAvaliador = { imoveisAvaliados: 0, notas: null, desde };
    const parceiros = ((parc.data ?? []) as { id: string }[]).map((r) => r.id);
    if (parceiros.length === 0) return nada;
    const cred = await admin.from("avaliadores_credenciamento").select("id").in("parceiro_id", parceiros);
    if (cred.error) return null;
    const creds = ((cred.data ?? []) as { id: string }[]).map((r) => r.id);
    if (creds.length === 0) return nada;
    const [ped, cond] = await Promise.all([
      admin.from("vistoria_pedidos").select("status, property_id").in("avaliador_id", creds).eq("status", STATUS_AVALIACAO_CONCLUIDA).eq("teste", false),
      admin.from("vistoria_conduta").select("pontualidade, cordialidade, cuidado").in("avaliador_id", creds).eq("autor", "dono").not("publicada_em", "is", null),
    ]);
    if (ped.error || cond.error) return null;
    const linhas = (cond.data ?? []) as Record<string, number>[];
    const media = notaConduta(linhas);
    return {
      imoveisAvaliados: contarImoveisAvaliados((ped.data ?? []) as { status: string | null; property_id: string | null }[]),
      notas: media === null ? null : { media, n: linhas.length },
      desde,
    };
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
