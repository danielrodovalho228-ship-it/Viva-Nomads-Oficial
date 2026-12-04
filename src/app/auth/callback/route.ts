import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { safeInternalPath } from "@/lib/safe-redirect";
import { cadastroFechado } from "@/lib/integracoes";
import { decidirVoltaSocial } from "@/lib/auth/entrada-social";

/**
 * Troca o código OAuth/magic-link por uma sessão e redireciona ao destino (que passa pelo proxy: papel e segundo
 * fator da equipe valem para qualquer provedor). E1308: com o cadastro fechado, a conta que acabou de nascer só pelo
 * provedor é recusada — sai a sessão e sai a conta. Erro do provedor (cadastro desligado no Auth, conta banida):
 * /auth com um aviso fixo, sem os detalhes do provedor.
 */
export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  // A7: `next` só pode ser caminho interno; nunca concatenar com a origem.
  const next = safeInternalPath(searchParams.get("next"));

  if (code) {
    const supabase = await createClient();
    if (supabase) {
      const { error } = await supabase.auth.exchangeCodeForSession(code);
      if (!error) {
        const { data } = await supabase.auth.getUser();
        const user = data?.user ?? null;
        if (decidirVoltaSocial({ fechado: cadastroFechado(), user, agora: new Date() }) === "recusar-sem-conta" && user) {
          await supabase.auth.signOut({ scope: "local" });
          await createAdminClient()?.auth.admin.deleteUser(user.id).catch(() => null);
          return NextResponse.redirect(`${origin}/auth?social=sem-conta`);
        }
        return NextResponse.redirect(new URL(next, origin));
      }
    }
  }

  // Volta do provedor com erro (o Supabase manda ?error=…): aviso fixo na entrada.
  if (searchParams.get("error")) return NextResponse.redirect(`${origin}/auth?social=falhou`);
  return NextResponse.redirect(`${origin}/auth`);
}
