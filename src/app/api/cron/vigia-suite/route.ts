import { NextResponse } from "next/server";
import { avisarValidade, chaveRecusada, diasAteValidade, ErroLeituraVigia, rodarVigia, validadeDoToken } from "@/lib/laboratorio/vigia-suite";
import { alertarValidadeDaVigia, alertarVigiaChaveRecusada, alertarVigiaSemChave } from "@/lib/notifications/alertas-operacionais";

/**
 * ORDEM-DUET-273 — a vigia da suíte do laboratório. Exige `Authorization: Bearer <CRON_SECRET>`.
 * Corre 15 min depois de cada slot do laboratorio.yml (vercel.json: "32 7,15,23 * * *"). Se a corrida do slot não
 * arrancou na main, despacha o workflow com o token GITHUB_WATCHDOG_TOKEN (fine-grained, só este repo, Actions
 * leitura+escrita). `?verificar=1` só lê as corridas (a prova da leitura autenticada), sem despachar.
 * O token nunca vai para a resposta nem para o log.
 * ORDEM-DUET-2054 (c): em PRODUÇÃO, sem o token, a vigia avisa a equipa sozinha (alerta operacional, no máximo 1 por
 * hora). ORDEM-DUET-2055: com o token, confere a validade configurada e avisa (1 vez por dia de Brasília) quando está
 * perto de expirar; o aviso nunca impede a vigia de correr. ORDEM-DUET-2056 §3: se o GitHub recusa o token (401/403,
 * na leitura ou no despacho), o mesmo alerta operacional do token em falta, com o mesmo tecto de um por hora.
 */
export async function GET(request: Request) {
  const segredo = process.env.CRON_SECRET;
  if (!segredo) return NextResponse.json({ error: "CRON_SECRET não configurado." }, { status: 503 });
  if (request.headers.get("authorization") !== `Bearer ${segredo}`) return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  const chave = process.env.GITHUB_WATCHDOG_TOKEN?.trim();
  if (!chave) {
    console.error("vigia-suite: GITHUB_WATCHDOG_TOKEN não configurado");
    if (process.env.VERCEL_ENV === "production") await alertarVigiaSemChave(new Date());
    return NextResponse.json({ error: "GITHUB_WATCHDOG_TOKEN não configurado." }, { status: 503 });
  }
  await conferirValidade(new Date());
  const verificar = new URL(request.url).searchParams.get("verificar") === "1";
  try {
    const resultado = await rodarVigia({ token: chave, agora: new Date(), verificar });
    console.log(`vigia-suite: ${JSON.stringify({ verificar, ...resultado })}`);
    await avisarRecusa(resultado.estadoDespacho);
    return NextResponse.json({ ok: true, verificar, ...resultado });
  } catch (e) {
    const motivo = e instanceof Error ? e.message : "erro";
    console.error(`vigia-suite: ${motivo}`);
    if (e instanceof ErroLeituraVigia) await avisarRecusa(e.estado);
    return NextResponse.json({ error: motivo }, { status: 502 });
  }
}

/** ORDEM-DUET-2056 §3: o token recusado pelo GitHub (401/403) alerta em produção, como o token em falta. */
async function avisarRecusa(estado: number | undefined): Promise<void> {
  if (process.env.VERCEL_ENV === "production" && chaveRecusada(estado)) await alertarVigiaChaveRecusada(estado!, new Date());
}

/** ORDEM-DUET-2055: o aviso da validade do token. Data mal escrita → só a linha crítica. Nunca lança. */
async function conferirValidade(agora: Date): Promise<void> {
  try {
    const validade = validadeDoToken();
    const dias = diasAteValidade(validade, agora);
    if (dias === null) {
      console.error("[ALERTA CRÍTICO vigia] a validade configurada do GITHUB_WATCHDOG_TOKEN está mal escrita (use AAAA-MM-DD).");
      return;
    }
    if (avisarValidade(dias)) await alertarValidadeDaVigia(validade, dias, agora);
  } catch {
    /* o aviso é best-effort: a vigia corre na mesma */
  }
}
