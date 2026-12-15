import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { safeInternalPath } from "@/lib/safe-redirect";
import { cadastroFechado } from "@/lib/integracoes";
import { contaNova } from "@/lib/seguranca/codigo-acesso";
import { gravarEvento } from "@/lib/eventos/gravar";
import { registrarEntradaNoLogin } from "@/lib/seguranca/registrar-entrada-servidor";
import {
  CAMPOS_PERFIL_PREENCHIDO,
  PROVEDOR_DO_APAGAMENTO,
  caminhoDaVoltaSocial,
  contaNascidaNesteLogin,
  decidirVoltaSocial,
  destinoDaVoltaSocial,
  linhaDoApagamento,
  retirarFotoDosMetadados,
} from "@/lib/auth/entrada-social";

/**
 * Troca o código OAuth/magic-link por uma sessão e redireciona ao destino (que passa pelo proxy: papel e segundo
 * fator da equipe valem para qualquer provedor). E1308 (ORDEM-1758):
 *  - a foto do provedor sai dos metadados do Auth (só nome e e-mail ficam);
 *  - com o cadastro fechado, a conta nascida neste login pelo Google é recusada (sai a sessão); apaga-se só com o
 *    perfil sem nada preenchido, e cada apagamento deixa uma linha de diagnóstico;
 *  - conta nova segue pela mesma tela de intenção da entrada por código e grava o MESMO concluir_cadastro, com o
 *    caminho anotado (ORDEM-DUET-1762; a entrada por código grava-o no navegador com o caminho "codigo").
 * Erro do provedor (cadastro desligado no Auth, conta banida): /auth com um aviso fixo, sem os detalhes do provedor.
 */
export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  // A7: `next` só pode ser caminho interno; nunca concatenar com a origem.
  const next = safeInternalPath(searchParams.get("next"));

  if (code) {
    const supabase = await createClient();
    if (supabase) {
      const { data: troca, error } = await supabase.auth.exchangeCodeForSession(code);
      if (!error) {
        const { data } = await supabase.auth.getUser();
        const user = data?.user ?? null;
        const agora = new Date();

        // Só nome e e-mail: a foto do provedor não fica nos metadados do Auth.
        const semFoto = retirarFotoDosMetadados(user?.user_metadata);
        if (semFoto) await supabase.auth.updateUser({ data: semFoto }).catch(() => null);

        const fechado = cadastroFechado();
        let perfil: Record<string, unknown> | null | "erro" | undefined;
        if (fechado && user && contaNascidaNesteLogin(user, agora)) {
          const lido = await supabase.from("profiles").select(CAMPOS_PERFIL_PREENCHIDO.join(",")).eq("id", user.id).maybeSingle();
          perfil = lido.error ? "erro" : ((lido.data as Record<string, unknown> | null) ?? null);
        }
        const volta = decidirVoltaSocial({ fechado, user, agora, perfil });
        if (volta !== "seguir" && user) {
          await supabase.auth.signOut({ scope: "local" });
          if (volta === "recusar-e-apagar") {
            const apagou = await createAdminClient()?.auth.admin.deleteUser(user.id).catch(() => null);
            console.warn(linhaDoApagamento({ id: user.id, criadaEm: user.created_at, agora, ok: !!apagou && !apagou.error }));
          }
          return NextResponse.redirect(`${origin}/auth?social=sem-conta&provedor=${PROVEDOR_DO_APAGAMENTO}`);
        }
        if (user && contaNova(user.created_at, agora.getTime())) {
          await gravarEvento(request, { tipo: "concluir_cadastro", imovel_id: null, cidade_chave: null, plataforma: "web", caminho: caminhoDaVoltaSocial(user) }, user.id);
        }
        // Segurança F2c (remordida da Pista 3): a entrada social também regista o aparelho (e o alerta de aparelho novo).
        if (user) await registrarEntradaNoLogin({ id: user.id, email: user.email ?? null }, troca?.session?.access_token, request.headers.get("user-agent"));
        return NextResponse.redirect(new URL(destinoDaVoltaSocial(next, user, agora), origin));
      }
    }
  }

  // Volta do provedor com erro (o Supabase manda ?error=…): aviso fixo na entrada.
  if (searchParams.get("error")) return NextResponse.redirect(`${origin}/auth?social=falhou`);
  return NextResponse.redirect(`${origin}/auth`);
}
