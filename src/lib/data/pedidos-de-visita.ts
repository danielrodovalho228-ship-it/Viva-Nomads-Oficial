import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { contarPedidosDeVisita } from "@/lib/ferramentas/desempenho-tela";
import { DIAS_PERIODO } from "@/lib/anuncio/desempenho";

/*
  E1473: os pedidos de visita recebidos em cada casa do DONO nos últimos 30 dias (a tabela das visitas, por vídeo e
  presenciais). Recebe só os ids das casas do próprio dono (listMyProperties). Falha de leitura rejeita: a tela diz "—".
*/
export async function pedidosDeVisitaPorCasa(ids: string[], agora: Date): Promise<Map<string, number>> {
  if (!ids.length) return new Map();
  const desde = new Date(agora.getTime() - DIAS_PERIODO * 86_400_000).toISOString();
  const admin = createAdminClient();
  if (!admin) throw new Error("[pedidos de visita] sem cliente de serviço");
  const { data, error } = await admin
    .from("visitas_video")
    .select("property_id, criado_em")
    .in("property_id", ids)
    .gte("criado_em", desde)
    .limit(20000);
  if (error) throw new Error(`[pedidos de visita] ${error.message}`);
  return contarPedidosDeVisita(
    ids,
    (data ?? []) as { property_id: string; criado_em: string }[],
    desde,
  );
}
