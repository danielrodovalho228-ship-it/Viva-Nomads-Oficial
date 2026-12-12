import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { verificarDocumentosDosPagamentos } from "@/lib/fiscal/verificacao-diaria";

/**
 * E1460 fatia 1 — a verificação diária dos documentos dos pagamentos (cadeado 1): os confirmados há mais de 1 hora sem
 * documento têm nova tentativa; se algum continuar sem documento, a rota responde 500 (a execução do cron fica como
 * falhada) com as contagens, nunca ids nem dados. Exige `Authorization: Bearer <CRON_SECRET>`.
 */
export async function GET(request: Request) {
  const segredo = process.env.CRON_SECRET;
  if (!segredo) return NextResponse.json({ error: "CRON_SECRET não configurado." }, { status: 503 });
  if (request.headers.get("authorization") !== `Bearer ${segredo}`) return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  const admin = createAdminClient();
  if (!admin) return NextResponse.json({ error: "Serviço indisponível." }, { status: 503 });
  const r = await verificarDocumentosDosPagamentos(admin, new Date());
  if (!r.ok) console.error("[documentos] verificação diária: pagamentos confirmados sem documento", { encontrados: r.encontrados, semDocumento: r.semDocumento, leitura: r.erro ? "falhou" : "ok" });
  return NextResponse.json(r, { status: r.ok ? 200 : 500 });
}
