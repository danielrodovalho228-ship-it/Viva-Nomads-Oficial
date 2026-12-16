import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { consumirLimite, HORA } from "@/lib/limites";
import { gerarIcs, ocupacoesParaIcs, segredoCalendario, tokenCalendarioValido } from "@/lib/calendario/ical";
import { lerOcupacao } from "@/lib/data/ocupacao";
import { versaoDoLinkCalendario } from "@/lib/calendario/exportacao-servidor";

/**
 * iCal de exportação do imóvel (ordem 7f905568, parte 1). Link secreto (HMAC do imóvel); o Airbnb/Booking/Vrbo
 * busca de tempos em tempos. Só datas "Ocupado" — pela leitura ÚNICA da ocupação (E1298, lerOcupacao): contratos que
 * ocupam o imóvel e os bloqueios MANUAIS do dono (E44); o que veio importado de outro site não volta para fora
 * (semImportados). Leitura falhada → 503: nunca um calendário parcial, que liberaria noites ocupadas lá fora.
 * Nenhum dado do inquilino.
 */
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function GET(request: Request, ctx: { params: Promise<{ id: string; token: string }> }) {
  const { id, token } = await ctx.params;
  const limpo = token.replace(/\.ics$/i, "");
  if (!UUID.test(id)) return new NextResponse("Não encontrado.", { status: 404 });
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "anon";
  if (!(await consumirLimite(`ical:${id}:${ip}`, 120, HORA))) {
    return new NextResponse("Muitas consultas.", { status: 429 });
  }
  const admin = createAdminClient();
  if (!admin) return new NextResponse("Serviço indisponível.", { status: 503 });
  // E2411: o token vale contra a versão ATUAL do link (o dono pode gerar outro; o antigo deixa de responder).
  const versao = await versaoDoLinkCalendario(admin, id);
  if (versao === null) return new NextResponse("Serviço indisponível.", { status: 503 });
  if (!tokenCalendarioValido(id, limpo, segredoCalendario(), versao)) {
    return new NextResponse("Não encontrado.", { status: 404 });
  }

  let ocupacao: Awaited<ReturnType<typeof lerOcupacao>>;
  try {
    ocupacao = await lerOcupacao([id], { blocos: admin, contratos: admin }, { semImportados: true });
  } catch {
    return new NextResponse("Serviço indisponível.", { status: 503 });
  }

  const ics = gerarIcs(id, ocupacoesParaIcs(ocupacao.get(id) ?? []), new Date());
  return new NextResponse(ics, {
    headers: { "Content-Type": "text/calendar; charset=utf-8", "Cache-Control": "private, max-age=900" },
  });
}
