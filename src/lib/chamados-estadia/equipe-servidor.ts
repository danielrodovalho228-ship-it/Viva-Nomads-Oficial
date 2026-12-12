/*
  E1470 F3 — a equipa entra no chamado da estadia (servidor; não é "use server": só o chamam o pedido de ajuda e o cron).
  O chamado da Central ligado à ordem sobe uma prioridade, passa a uma pessoa da equipe (responsavel_tipo humano),
  regista o evento e a equipe é avisada. Sem chamado ligado, não faz nada (devolve false).
*/
import type { SupabaseClient } from "@supabase/supabase-js";
import { avisarEquipe, type ChamadoResumo } from "@/lib/atendimento/servidor";
import { prioridadeAcima } from "@/lib/atendimento/autonomo";

export async function equipeEntraNoChamado(
  admin: SupabaseClient,
  i: {
    serviceOrderId: string;
    ator: { tipo: "usuario" | "sistema"; id?: string | null };
    acao: string;
    detalhe: string;
    motivoEquipe: string;
  },
): Promise<boolean> {
  const { data: ch } = await admin
    .from("chamados")
    .select(
      "id, numero_publico, assunto, prioridade, usuario_id, visitante_email, visitante_nome",
    )
    .eq("service_order_id", i.serviceOrderId)
    .maybeSingle();
  const c = ch as
    | (ChamadoResumo & { prioridade: "p1" | "p2" | "p3" | "p4" })
    | null;
  if (!c) return false;
  const nova = prioridadeAcima(c.prioridade);
  await admin
    .from("chamados")
    .update({ prioridade: nova, responsavel_tipo: "humano" })
    .eq("id", c.id);
  await admin
    .from("chamado_eventos")
    .insert({
      chamado_id: c.id,
      ator_tipo: i.ator.tipo,
      ator_id: i.ator.id ?? null,
      acao: i.acao,
      de: c.prioridade,
      para: nova,
      detalhe: i.detalhe,
    });
  await avisarEquipe({ ...c, prioridade: nova }, i.motivoEquipe);
  return true;
}
