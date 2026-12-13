import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { hojeEmBrasilia } from "@/lib/checkin";
import { proximos30Dias, type EntradaProximos, type ProximosDoDono } from "@/lib/painel/proximos-30-dias";

/*
  E1425, fatia 2 — as fontes do bloco "Próximos 30 dias", lidas no servidor. Sem "use server": função interna.
  O dono vem da SESSÃO; o cliente de serviço só lê o que é dos imóveis desse dono.
   • Chegadas, Saídas e Contratos a terminar ← contratos (status, assinaturas) + contrato_blocos (inicio, fim, status).
   • Visitas ← visitas_video do dono (status, horario_confirmado) e vistoria_pedidos dos imóveis dele (agendado_para).
  Qualquer falha de leitura LANÇA: o Início mostra "sem leitura", nunca "nada nos próximos 30 dias".
*/

const VAZIO: EntradaProximos = { imoveis: [], contratos: [], visitas: [], avaliacoes: [] };

function exigir<T>(r: { data: T | null; error: { message: string } | null }, fonte: string): T {
  if (r.error) throw new Error(`próximos 30 dias (${fonte}): ${r.error.message}`);
  return (r.data ?? []) as T;
}

export async function entradaProximosDoDono(admin: SupabaseClient, ownerId: string): Promise<EntradaProximos> {
  if (!ownerId) return VAZIO;
  const imoveis = exigir<{ id: string; title: string | null }[]>(await admin.from("properties").select("id, title").eq("owner_id", ownerId), "imóveis");
  if (imoveis.length === 0) return VAZIO;
  const ids = imoveis.map((i) => i.id);
  const [contratos, visitas, avaliacoes] = await Promise.all([
    admin.from("contratos").select("id, property_id, status, assinado_proprietario_em, assinado_inquilino_em").in("property_id", ids).eq("status", "ativo"),
    admin.from("visitas_video").select("id, property_id, modalidade, status, horario_confirmado").eq("owner_id", ownerId).eq("status", "confirmado"),
    admin.from("vistoria_pedidos").select("id, property_id, status, agendado_para").in("property_id", ids).eq("status", "agendado"),
  ]);
  const linhasContratos = exigir<{ id: string; property_id: string; status: string; assinado_proprietario_em: string | null; assinado_inquilino_em: string | null }[]>(contratos, "contratos");
  const linhasVisitas = exigir<{ id: string; property_id: string; modalidade: string | null; status: string; horario_confirmado: string | null }[]>(visitas, "visitas");
  const linhasAvaliacoes = exigir<{ id: string; property_id: string; status: string; agendado_para: string | null }[]>(avaliacoes, "visitas de avaliação");
  const blocos = linhasContratos.length
    ? exigir<{ contrato_id: string; inicio: string | null; fim: string | null; status: string | null }[]>(
        await admin.from("contrato_blocos").select("contrato_id, inicio, fim, status").in("contrato_id", linhasContratos.map((c) => c.id)),
        "blocos",
      )
    : [];
  return {
    imoveis: imoveis.map((i) => ({ id: i.id, titulo: i.title ?? "" })),
    contratos: linhasContratos.map((c) => ({
      id: c.id,
      propertyId: c.property_id,
      status: c.status,
      assinadoPelasDuas: !!c.assinado_proprietario_em && !!c.assinado_inquilino_em,
      blocos: blocos.filter((b) => b.contrato_id === c.id).map((b) => ({ inicio: b.inicio ?? null, fim: b.fim ?? null, status: b.status ?? null })),
    })),
    visitas: linhasVisitas.map((v) => ({ id: v.id, propertyId: v.property_id, modalidade: v.modalidade ?? null, status: v.status, horarioConfirmado: v.horario_confirmado ?? null })),
    avaliacoes: linhasAvaliacoes,
  };
}

/** O bloco de quem está na sessão. Sem sessão: null (nada a mostrar). Sem cliente de serviço ou com falha: LANÇA. */
export async function lerProximos30Dias(agora: Date): Promise<ProximosDoDono | null> {
  const supabase = await createClient();
  if (!supabase) return null;
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;
  const admin = createAdminClient();
  if (!admin) throw new Error("próximos 30 dias: sem cliente de serviço");
  return proximos30Dias(await entradaProximosDoDono(admin, user.id), hojeEmBrasilia(agora));
}
