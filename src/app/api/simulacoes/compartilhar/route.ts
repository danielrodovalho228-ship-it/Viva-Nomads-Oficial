import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { consumirLimite, HORA } from "@/lib/limites";
import { leitorHttp, lerIndices, memoriaDoProcesso } from "@/lib/indices/bcb";
import { TOKEN_RE, cdiConfirmado, entradaDoPedido, folhaDaSimulacao, hrefDaSimulacao, imoveisAtivosDoPedido, novoToken } from "@/lib/simulador-compartilhar";

export const dynamic = "force-dynamic";

/** Até 30 links por pessoa por hora. */
const LIMITE_HORA = 30;

/** A pessoa com sessão e o cliente do servidor; sem sessão, a resposta 401 pronta. */
async function quem() {
  const supabase = await createClient();
  const admin = createAdminClient();
  if (!supabase || !admin) return { erro: NextResponse.json({ error: "Indisponível no momento." }, { status: 503 }) } as const;
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { erro: NextResponse.json({ error: "Entre na sua conta para compartilhar a simulação." }, { status: 401 }) } as const;
  return { user, admin } as const;
}

/**
 * E1362 (perna do compartilhamento): cria o link só de leitura da simulação. Pede sessão. O navegador manda SÓ a entrada
 * (os números digitados), o nº de imóveis ativos, se é o exemplo e o CDI que usou (data e valor); a folha (o retrato) é
 * calculada AQUI, a mesma do PDF. O CDI só entra com o nome do Banco Central se bater com o que o servidor leu dele.
 * Grava o token, a folha e o autor (o autor nunca sai na página pública: serve para o link morrer com a conta apagada e
 * para o dono revogar).
 */
export async function POST(request: Request) {
  const q = await quem();
  if ("erro" in q) return q.erro;
  const { user, admin } = q;

  const body = (await request.json().catch(() => ({}))) as { entrada?: unknown; imoveisAtivos?: unknown; exemplo?: unknown; cdi?: unknown };
  const entrada = entradaDoPedido(body.entrada);
  const imoveisAtivos = imoveisAtivosDoPedido(body.imoveisAtivos);
  if (!entrada || imoveisAtivos === null) return NextResponse.json({ error: "Os números da simulação não estão completos." }, { status: 400 });
  const cdiDoServidor = body.cdi ? (await lerIndices(leitorHttp, memoriaDoProcesso)).indices.find((i) => i.chave === "cdi") : undefined;
  const cdi = cdiConfirmado(body.cdi, cdiDoServidor, entrada.rendimentoPct);
  const folha = folhaDaSimulacao(entrada, imoveisAtivos, body.exemplo === true, cdi);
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

/** Os links que ESTA pessoa criou (os 50 mais novos): o endereço, o título e a data. Só dela. */
export async function GET() {
  const q = await quem();
  if ("erro" in q) return q.erro;
  const { data, error } = await q.admin
    .from("simulacoes_compartilhadas")
    .select("token, criado_em, titulo:folha->>titulo")
    .eq("autor_id", q.user.id)
    .order("criado_em", { ascending: false })
    .limit(50);
  if (error) return NextResponse.json({ error: "Não conseguimos ler os seus links agora." }, { status: 500 });
  return NextResponse.json({
    links: (data ?? []).map((l) => ({ href: hrefDaSimulacao(l.token as string), titulo: l.titulo as string, criadoEm: l.criado_em as string })),
  });
}

/**
 * Decisão do Gerente (10/12, ponto 2): o dono revoga um link já enviado. O link revogado sai da tabela e passa a
 * responder como inexistente (a página dá 404). Só o autor revoga o seu.
 */
export async function DELETE(request: Request) {
  const q = await quem();
  if ("erro" in q) return q.erro;
  const body = (await request.json().catch(() => ({}))) as { token?: unknown };
  const token = typeof body.token === "string" && TOKEN_RE.test(body.token) ? body.token : null;
  if (!token) return NextResponse.json({ error: "Link inválido." }, { status: 400 });
  const { data, error } = await q.admin
    .from("simulacoes_compartilhadas")
    .delete()
    .eq("token", token)
    .eq("autor_id", q.user.id)
    .select("token");
  if (error) return NextResponse.json({ error: "Não conseguimos revogar o link agora. Tente de novo." }, { status: 500 });
  if (!data?.length) return NextResponse.json({ error: "Link não encontrado." }, { status: 404 });
  return NextResponse.json({ ok: true });
}
