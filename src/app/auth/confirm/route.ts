import { NextResponse } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { safeInternalPath } from "@/lib/safe-redirect";
import { destinoDoLink } from "@/lib/auth/entrada";
import { registrarEntradaNoLogin } from "@/lib/seguranca/registrar-entrada-servidor";

/**
 * Confirmação de e-mail via `token_hash` + `verifyOtp` — fluxo server-side
 * recomendado pelo Supabase e ROBUSTO contra o "pré-carregamento" de links
 * (scanners de webmail/antivírus que abriam o link antes do usuário e quebravam
 * o fluxo PKCE do /auth/callback, deixando o e-mail como "não confirmado").
 *
 * Os templates de e-mail do Supabase apontam para cá, por tipo, ex.:
 *   {{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=recovery&next=/auth/reset
 * 49-C1: o cadastro e a entrada são por código; um link antigo de cadastro (type=signup) que ainda esteja na caixa
 * de alguém continua valendo e cai no mesmo destino da entrada por código (tela de intenção da conta nova).
 */
export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const token_hash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;
  // A7: `next` só pode ser caminho interno; nunca concatenar com a origem.
  // Recuperação de senha SEMPRE termina na tela de nova senha.
  const next = type === "recovery" ? "/auth/reset" : destinoDoLink(type, safeInternalPath(searchParams.get("next")));

  if (token_hash && type) {
    const supabase = await createClient();
    if (supabase) {
      const { data: link, error } = await supabase.auth.verifyOtp({ type, token_hash });
      // Confirmado (ou já confirmado antes por um pré-carregamento): segue ao destino.
      // No celular, a confirmação de cadastro passa pelo "Pronto!" (com "Voltar para o app").
      if (!error) {
        // Segurança F2c (remordida da Pista 3): a sessão aberta pelo link também regista o aparelho.
        if (link?.user) await registrarEntradaNoLogin({ id: link.user.id, email: link.user.email ?? null }, link.session?.access_token, request.headers.get("user-agent"));
        const celular = /Android|iPhone|iPad|iPod/i.test(request.headers.get("user-agent") ?? "");
        if (celular && type !== "recovery") return NextResponse.redirect(new URL(`/auth/pronto?next=${encodeURIComponent(next)}`, origin));
        return NextResponse.redirect(new URL(next, origin));
      }
    }
  }
  // Falha (token inválido/expirado): manda ao login com um aviso amigável.
  return NextResponse.redirect(`${origin}/auth?erro=confirmacao`);
}
