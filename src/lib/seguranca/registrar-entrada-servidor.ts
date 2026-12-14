/*
  Segurança F2c — o registo da entrada (aparelho conhecido / alerta de aparelho novo), no SERVIDOR. Sem "use server": as
  rotas de login e a ação do navegador importam daqui.

  Remordida da Pista 3 (#4720): o registo só corria no SIGNED_IN do navegador, e a entrada com senha (/api/auth/entrar),
  o social (/auth/callback) e o link (/auth/confirm) gravam a sessão no servidor sem esse evento: nenhum aparelho era
  guardado e nenhum alerta nascia. Agora cada um desses caminhos chama registrarEntradaNoLogin com a sessão NOVA (o
  session_id do token que o Auth acabou de devolver) e o aparelho do PEDIDO: o user agent que o Auth grava numa sessão
  criada no servidor é o do servidor, não o do aparelho da pessoa.
  Nunca derruba a entrada: um registo que falha regista o erro e segue.
*/
import type { SupabaseClient } from "@supabase/supabase-js";
import { createAdminClient } from "@/lib/supabase/admin";
import { sendEmail } from "@/lib/notifications/email";
import { htmlDoTexto } from "@/lib/conta/apagar-conta-servidor";
import { aparelhoDoUserAgent, quandoEmBrasilia } from "@/lib/seguranca/sessoes";
import { decidirEntrada, emailAparelhoNovo, type DecisaoEntrada } from "@/lib/seguranca/aparelho-novo";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** O session_id do token de acesso que o Auth acabou de devolver (só um UUID vale). Não confere a assinatura: o token
 *  vem da resposta do próprio Auth a este pedido, nunca do navegador. */
export function sessaoIdDoToken(token: string | null | undefined): string | null {
  if (!token) return null;
  try {
    const payload = JSON.parse(Buffer.from(token.split(".")[1] ?? "", "base64url").toString("utf8")) as { session_id?: unknown };
    return typeof payload.session_id === "string" && UUID.test(payload.session_id) ? payload.session_id : null;
  } catch {
    return null;
  }
}

/** Guarda o aparelho; num aparelho novo, cria o alerta (um por sessão) e manda o e-mail. */
export async function registrarEntradaDe(
  admin: SupabaseClient | null,
  o: { userId: string; email: string | null; sessaoId: string | null; userAgent: string | null }
): Promise<{ ok: boolean; decisao?: DecisaoEntrada }> {
  if (!admin || !o.userId || !o.sessaoId) {
    console.error("[entrada] sem cliente de serviço, pessoa ou sessão: a entrada não foi registada");
    return { ok: false };
  }
  try {
    const aparelho = aparelhoDoUserAgent(o.userAgent);
    const { data: conhecidos, error } = await admin.from("aparelhos_conhecidos").select("aparelho").eq("user_id", o.userId);
    if (error) {
      console.error("[entrada] leitura dos aparelhos falhou", error.message);
      return { ok: false };
    }
    const decisao = decidirEntrada(((conhecidos ?? []) as { aparelho: string }[]).map((c) => c.aparelho), aparelho);
    const agora = new Date().toISOString();
    await admin.from("aparelhos_conhecidos").upsert({ user_id: o.userId, aparelho, ultimo_em: agora }, { onConflict: "user_id,aparelho" });
    if (decisao === "novo") {
      const { data: criado } = await admin
        .from("alertas_aparelho")
        .upsert({ user_id: o.userId, sessao_id: o.sessaoId, aparelho }, { onConflict: "user_id,sessao_id", ignoreDuplicates: true })
        .select("id");
      // E-mail só quando o alerta nasceu agora (a mesma sessão não alerta duas vezes).
      if (o.email && Array.isArray(criado) && criado.length > 0) {
        const m = emailAparelhoNovo(aparelho, quandoEmBrasilia(agora) ?? "");
        await sendEmail({ to: o.email, subject: m.assunto, html: htmlDoTexto(m.texto), text: m.texto }).catch(() => undefined);
      }
    }
    return { ok: true, decisao };
  } catch (e) {
    console.error("[entrada] o registo da entrada lançou", e instanceof Error ? e.message : e);
    return { ok: false };
  }
}

/** Para as rotas de login: a pessoa, o token de acesso da sessão nova e o user agent do pedido. */
export async function registrarEntradaNoLogin(
  quem: { id: string; email: string | null },
  tokenDeAcesso: string | null | undefined,
  userAgent: string | null
): Promise<void> {
  try {
    await registrarEntradaDe(createAdminClient(), { userId: quem.id, email: quem.email, sessaoId: sessaoIdDoToken(tokenDeAcesso), userAgent });
  } catch (e) {
    console.error("[entrada] o registo da entrada lançou", e instanceof Error ? e.message : e);
  }
}
