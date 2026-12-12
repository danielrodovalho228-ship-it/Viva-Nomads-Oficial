import { NextResponse } from "next/server";
import { enviarResumosDiarios, recalcularPedidosSemCalculo } from "@/lib/data/pedidos-compat";
import { enviarResumosAlertaBusca } from "@/lib/data/alerta-busca-servidor";
import { avisarInteressadosDasCidades } from "@/lib/data/interessados-servidor";
import { RESUMO_SEMANAL_ATIVO } from "@/lib/flags";
import { resumoRodaHoje } from "@/lib/notifications/resumo-semanal";
import { enviarResumosSemanais } from "@/lib/notifications/resumo-semanal-servidor";

/**
 * Resumo diário dos pedidos compatíveis que passaram do limite de 5 e-mails
 * por dono por dia. Disparado pelo Cron da Vercel (vercel.json, 08:00 de
 * Brasília) com `Authorization: Bearer <CRON_SECRET>`. Sem o segredo
 * configurado, não roda (nunca fica aberto).
 */
export async function GET(request: Request) {
  const segredo = process.env.CRON_SECRET;
  if (!segredo) return NextResponse.json({ error: "CRON_SECRET não configurado." }, { status: 503 });
  if (request.headers.get("authorization") !== `Bearer ${segredo}`) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  }
  // Pedidos anteriores ao cálculo de compatibilidade: recalcula uma vez e avisa (ordem cfeb4105).
  const recalculo = await recalcularPedidosSemCalculo().catch(() => ({ pedidos: 0 }));
  // E375-B: às terças (Brasília), com a chave ligada, o resumo semanal sai ANTES do despacho da fila: os pendentes do
  // E264-B que couberem vão nele (marcados com o envio do resumo) e o teto do dia fica com o resumo. Sem cron novo.
  const agora = new Date();
  const resumoSemanal = resumoRodaHoje(agora, RESUMO_SEMANAL_ATIVO)
    ? await enviarResumosSemanais(agora).catch(() => ({ pessoas: 0, enviados: 0, porResultado: {} }))
    : null;
  const r = await enviarResumosDiarios();
  // Mesmo disparo diário: resumo dos alertas de busca salva que passaram do limite de 1/dia (ordem cb9a09e9).
  const alertas = await enviarResumosAlertaBusca().catch(() => ({ buscas: 0, enviados: 0 }));
  // E1418 F3: o mesmo disparo avisa a lista de interessados das cidades que ganharam a primeira casa (sem cron novo).
  const interessados = await avisarInteressadosDasCidades().catch(() => ({ avisados: 0, falhas: 0 }));
  return NextResponse.json({ ok: true, ...r, alertasBusca: alertas, recalculo, resumoSemanal, interessados });
}
