import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { integracoesSimuladas } from "@/lib/integracoes";
import { avisarAssinaturaAntesDaEntrada, cancelarContratosMortos } from "@/lib/contrato/contrato-morto-servidor";

/**
 * E1283 (lotes 58, 60, 61 e 62) — o contrato que ninguém assinou até à entrada, de hora em hora (vercel.json): o aviso
 * crítico das 24 h antes da âncora (uma vez por parte em falta) e, passada a âncora, o cancelamento do contrato sem
 * dinheiro (a função cancelar_contrato_morto da 0377). Exige `Authorization: Bearer <CRON_SECRET>`. Nunca mexe na
 * cobrança da taxa. Só no laboratório (INTEGRACOES_SIMULADAS=on): `?agora=<ISO>`.
 */
export async function GET(request: Request) {
  const segredo = process.env.CRON_SECRET;
  if (!segredo) return NextResponse.json({ error: "CRON_SECRET não configurado." }, { status: 503 });
  if (request.headers.get("authorization") !== `Bearer ${segredo}`) return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  const admin = createAdminClient();
  if (!admin) return NextResponse.json({ error: "Serviço indisponível." }, { status: 503 });
  const simulada = integracoesSimuladas() ? new URL(request.url).searchParams.get("agora") : null;
  const agora = simulada && Number.isFinite(Date.parse(simulada)) ? new Date(simulada) : new Date();
  const aviso = await avisarAssinaturaAntesDaEntrada(admin, agora);
  const cancelamento = await cancelarContratosMortos(admin, agora);
  return NextResponse.json({ ok: true, agora: agora.toISOString(), aviso, cancelamento });
}
