"use server";

/*
  Mensagens, fatia 1 — a LEITURA dos cartões da conversa (pedido fixo, proposta com a contraproposta, ficha "Sobre esta
  conversa"). Só lê: nada aqui marca a proposta como vista nem muda estado (abrir a proposta continua a ser o "Ver a
  proposta"). Só para as duas partes da conversa — o dono do imóvel e a moradora com um pedido nele ou com mensagem
  trocada com o dono sobre ele; qualquer outra pessoa recebe null. A montagem do que a tela mostra é a regra pura (lib/mensagens/cartoes-conversa.ts).
*/
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { COLUNAS_VERSAO, termosDaLinha, type LinhaVersao } from "@/lib/data/propostas-servidor";
import type { StatusProposta } from "@/lib/propostas/regras";
import type { DadosDosCartoes, LeadDaConversa, PropostaDaConversa } from "@/lib/mensagens/cartoes-conversa";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function cartoesDaConversa(propertyId: string, outroId: string): Promise<DadosDosCartoes | null> {
  // Os ids entram nos filtros do banco: só UUID.
  if (!UUID.test(String(propertyId)) || !UUID.test(String(outroId))) return null;
  const supabase = await createClient();
  if (!supabase) return null;
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user || user.id === outroId) return null;
  const admin = createAdminClient();
  if (!admin) return null;

  const { data: imovel } = await admin.from("properties").select("owner_id, title, city").eq("id", propertyId).maybeSingle();
  if (!imovel) return null;
  const donoId = imovel.owner_id as string;
  // Só as duas partes: eu sou o dono e o outro é a moradora, ou eu sou a moradora e o outro é o dono.
  if (user.id !== donoId && outroId !== donoId) return null;
  const lado = user.id === donoId ? "dono" : "morador";
  const moradoraId = lado === "dono" ? outroId : user.id;

  const { data: leadLinha } = await admin
    .from("leads")
    .select("id, created_at, inicio_desejado, fim_desejado, qtd_ocupantes, motivo_estadia")
    .eq("property_id", propertyId)
    .eq("tenant_id", moradoraId)
    .eq("owner_id", donoId)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  const lead: LeadDaConversa | null = leadLinha
    ? {
        id: leadLinha.id as string,
        criadoEm: leadLinha.created_at as string,
        inicio: (leadLinha.inicio_desejado as string | null) ?? null,
        fim: (leadLinha.fim_desejado as string | null) ?? null,
        ocupantes: (leadLinha.qtd_ocupantes as number | null) ?? null,
        motivo: (leadLinha.motivo_estadia as string | null) ?? null,
      }
    : null;

  // Sem pedido, só é parte quem já trocou mensagem com o outro sobre este imóvel (a conversa existe); senão, null.
  if (!lead) {
    const { data: msg } = await admin
      .from("messages")
      .select("id")
      .eq("property_id", propertyId)
      .or(`and(sender_id.eq.${user.id},receiver_id.eq.${outroId}),and(sender_id.eq.${outroId},receiver_id.eq.${user.id})`)
      .limit(1)
      .maybeSingle();
    if (!msg) return null;
  }

  let proposta: PropostaDaConversa | null = null;
  if (lead) {
    const { data: p } = await admin
      .from("propostas")
      .select("id, numero, status, owner_id, tenant_id")
      .eq("lead_id", lead.id)
      .eq("owner_id", donoId)
      .eq("tenant_id", moradoraId)
      .order("criada_em", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (p) {
      const { data: vs } = await admin.from("proposta_versoes").select(COLUNAS_VERSAO).eq("proposta_id", p.id).order("versao");
      const versoes = ((vs ?? []) as unknown as LinhaVersao[]).map((v) => ({ versao: v.versao, autor: v.autor, termos: termosDaLinha(v), pessoas: v.pessoas ?? null }));
      if (versoes.length > 0) proposta = { id: p.id as string, numero: p.numero as string, status: p.status as StatusProposta, versoes };
    }
  }

  return { lado, imovel: { titulo: (imovel.title as string) ?? "", cidade: (imovel.city as string | null) ?? null }, pedido: lead, proposta };
}
