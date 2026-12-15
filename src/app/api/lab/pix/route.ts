import { NextResponse } from "next/server";
import { integracoesSimuladas } from "@/lib/integracoes";
import { eventoSimulado, type EventoSimulado } from "@/lib/pix-morador/simulado";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const EVENTOS: readonly EventoSimulado[] = ["aguardando", "pago", "expirado"];

/**
 * SÓ LABORATÓRIO (E1458): o "banco" do Pix simulado avisa um evento da cobrança do contrato
 * (`?contrato=<id>&evento=aguardando|pago|expirado`). Fora do laboratório, 404 sempre.
 */
export async function GET(request: Request) {
  if (!integracoesSimuladas() || !process.env.LAB_OUTBOX) return new Response("Não encontrado.", { status: 404 });
  const url = new URL(request.url);
  const contrato = url.searchParams.get("contrato") ?? "";
  const evento = url.searchParams.get("evento") as EventoSimulado | null;
  if (!UUID.test(contrato) || !evento || !EVENTOS.includes(evento)) return NextResponse.json({ error: "contrato e evento obrigatórios." }, { status: 400 });
  const c = eventoSimulado(contrato, evento, Date.now());
  if (!c) return NextResponse.json({ error: "Sem código gerado para este contrato." }, { status: 404 });
  return NextResponse.json({ ok: true, status: c.status });
}
