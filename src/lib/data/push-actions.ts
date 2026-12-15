"use server";

import { createClient } from "@/lib/supabase/server";
import { ehAdmin } from "@/lib/data/admin-guard";
import { plataformaValida, podeEnviarTeste, tokenValido } from "@/lib/notifications/push-validacao";
import { sendPush } from "@/lib/notifications/push";
import { pushLigado } from "@/lib/notifications/preferencias";
import { CANAL_DA_CATEGORIA } from "@/lib/notifications/expo-push";

const historicoTeste = new Map<string, number[]>();

/**
 * Registra/atualiza o token de push do dispositivo do usuário logado.
 * Chamado pelo site dentro do app (Expo) depois que o celular libera as notificações.
 * Upsert por `token`: um token pertence a um aparelho/usuário.
 */
export async function registrarPushToken(
  token: string,
  platform: "android" | "ios" | "web"
): Promise<{ ok: boolean }> {
  if (!tokenValido(token) || !plataformaValida(platform)) return { ok: false };
  const supabase = await createClient();
  if (!supabase) return { ok: true }; // modo demo (sem Supabase)

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false };

  const { error } = await supabase.from("push_tokens").upsert(
    { token, platform, user_id: user.id, updated_at: new Date().toISOString() },
    { onConflict: "token" }
  );
  if (error) {
    // Tabela ainda não migrada (0048) ou erro transitório: não quebra o app.
    console.error("[push] falha ao registrar token:", error.message);
    return { ok: false };
  }
  return { ok: true };
}

/**
 * Remove o token do APARELHO ao sair da conta (celular compartilhado): sem isso,
 * o próximo usuário receberia as notificações da conta anterior. RLS garante que
 * só se apaga um token do próprio usuário.
 */
export async function removerPushToken(token: string): Promise<{ ok: boolean }> {
  if (!token) return { ok: false };
  const supabase = await createClient();
  if (!supabase) return { ok: true };

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false };

  const { error } = await supabase
    .from("push_tokens")
    .delete()
    .eq("token", token)
    .eq("user_id", user.id);
  if (error) {
    console.error("[push] falha ao remover token:", error.message);
    return { ok: false };
  }
  return { ok: true };
}

/**
 * E391 (1) — "Sair de todos os aparelhos": apaga TODOS os tokens de push do próprio usuário, para que um aparelho
 * perdido deixe de receber as notificações junto com o fim da sessão. Chamado ANTES do signOut global (ainda logado).
 */
export async function removerTodosPushTokens(): Promise<{ ok: boolean }> {
  const supabase = await createClient();
  if (!supabase) return { ok: true };

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false };

  const { error } = await supabase.from("push_tokens").delete().eq("user_id", user.id);
  if (error) {
    console.error("[push] falha ao remover os tokens:", error.message);
    return { ok: false };
  }
  return { ok: true };
}

/**
 * Segurança F1 — "Fechar as outras sessões": apaga os tokens de push do próprio usuário, MENOS o deste aparelho, antes
 * do signOut({ scope: "others" }). Sem token deste aparelho (navegador sem push), saem todos: nenhum fica por engano.
 */
export async function removerPushTokensDosOutros(tokenDeste: string | null): Promise<{ ok: boolean }> {
  const supabase = await createClient();
  if (!supabase) return { ok: true };

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false };

  let q = supabase.from("push_tokens").delete().eq("user_id", user.id);
  if (tokenDeste) q = q.neq("token", tokenDeste);
  const { error } = await q;
  if (error) {
    console.error("[push] falha ao remover os tokens dos outros aparelhos:", error.message);
    return { ok: false };
  }
  return { ok: true };
}

/** /admin: push de teste para os aparelhos do PRÓPRIO admin. Só admin; 5 por hora. */
export async function enviarPushDeTeste(): Promise<{ ok: boolean; erro?: string; enviados?: number }> {
  const supabase = await createClient();
  if (!supabase) return { ok: false, erro: "Indisponível em modo demonstração." };
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user || !(await ehAdmin(supabase, user.id))) return { ok: false, erro: "Sem permissão." };
  if (!podeEnviarTeste(historicoTeste, user.id)) return { ok: false, erro: "Limite de 5 testes por hora. Tente mais tarde." };
  const r = await sendPush({
    userId: user.id,
    title: "Viva Nomads · teste",
    body: "Se você viu isto, o push está funcionando.",
    url: "/admin/agentes",
    // E1353: o teste do admin não é evento da matriz → "Outros avisos".
    canal: CANAL_DA_CATEGORIA.outros,
  });
  if ("skipped" in r && !pushLigado(user.user_metadata as Record<string, unknown> | undefined)) {
    return { ok: false, erro: "O push está desligado em Conta › Notificações. Ligue e tente de novo." };
  }
  const enviados = "sent" in r ? r.sent : 0;
  return enviados > 0
    ? { ok: true, enviados }
    : { ok: false, erro: "Nenhum aparelho recebeu. Abra o app, toque em “Ativar notificações” e tente de novo." };
}
