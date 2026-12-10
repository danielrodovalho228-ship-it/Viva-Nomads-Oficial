import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { consumirLimite, HORA } from "@/lib/limites";
import { entradaDoPedido, folhaDaSimulacao, hrefDaSimulacao, imoveisAtivosDoPedido, novoToken } from "@/lib/simulador-compartilhar";

export const dynamic = "force-dynamic";

/** Até 30 links por pessoa por hora. */
const LIMITE_HORA = 30;

/**
 * E1362 (perna do compartilhamento): cria o link só de leitura da simulação. Pede sessão. O navegador manda SÓ a entrada
 * (os números digitados), o nº de imóveis ativos e se é o exemplo; a folha (o retrato) é calculada AQUI, a mesma do PDF.
 * Grava o token, a folha e o autor (o autor nunca sai na página pública: serve para o link morrer com a conta apagada).
 */
export async function POST(request: Request) {
  const supabase = await createClient();
  const admin = createAdminClient();
  if (!supabase || !admin) return NextResponse.json({ error: "Indisponível no momento." }, { status: 503 });

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Entre na sua conta para compartilhar a simulação." }, { status: 401 });

  const body = (await request.json().catch(() => ({}))) as { entrada?: unknown; imoveisAtivos?: unknown; exemplo?: unknown };
  const entrada = entradaDoPedido(body.entrada);
  const imoveisAtivos = imoveisAtivosDoPedido(body.imoveisAtivos);
  if (!entrada || imoveisAtivos === null) return NextResponse.json({ error: "Os números da simulação não estão completos." }, { status: 400 });
  const folha = folhaDaSimulacao(entrada, imoveisAtivos, body.exemplo === true);
  if (!folha) return NextResponse.json({ error: "Digite o valor mensal e os meses ocupados para compartilhar." }, { status: 400 });

  if (!(await consumirLimite(`simulacao-compartilhar:${user.id}`, LIMITE_HORA, HORA))) {
    return NextResponse.json({ error: "Você criou muitos links seguidos. Tente de novo daqui a pouco." }, { status: 429 });
  }

  const token = novoToken(randomBytes);
  const { error } = await admin
    .from("simulacoes_compartilhadas")
    .insert({ token, folha, autor_id: user.id });
  if (error) return NextResponse.json({ error: "Não conseguimos criar o link agora. Tente de novo." }, { status: 500 });
  return NextResponse.json({ ok: true, href: hrefDaSimulacao(token) });
}
