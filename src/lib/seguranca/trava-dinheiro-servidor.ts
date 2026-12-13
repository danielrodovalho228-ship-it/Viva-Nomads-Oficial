/*
  Segurança F2c — a trava do dinheiro, lida e gravada no servidor (cliente admin; sem "use server": as ações importam
  daqui). A regra é pura (aparelho-novo.ts#travaAtiva): ativa até um laudo de identidade confirmado depois dela.

  Decisão do Daniel (13/12, opção a): enquanto a verificação de identidade não estiver ativa, a trava fica DESLIGADA
  (travaDoNaoFuiEuLigada(VERIFICACAO_IDENTIDADE_ATIVA) = false): nada se grava em travas_dinheiro e nenhuma linha que
  exista tem efeito. Com a trava ligada (quando a verificação entrar), cura da Pista 3 (#4720): toda a leitura que falha,
  lança, não tem admin ou não tem pessoa conta como TRAVADO, e regista o erro; a escrita que falha devolve "falhou" (o
  chamador nunca promete que travou) e regista o erro. O parâmetro `ligada` existe para os testes correrem o fluxo ligado.
*/
import type { SupabaseClient } from "@supabase/supabase-js";
import { createAdminClient } from "@/lib/supabase/admin";
import { integracoesSimuladas } from "@/lib/integracoes";
import type { LaudoCafGravado } from "@/lib/documento/conferencia-matricula";
import { estadoIdentidadeDe } from "@/lib/identidade/estado";
import { travaAtiva, travaDoNaoFuiEuLigada, VERIFICACAO_IDENTIDADE_ATIVA, type ResultadoTrava } from "@/lib/seguranca/aparelho-novo";

const LIGADA = travaDoNaoFuiEuLigada(VERIFICACAO_IDENTIDADE_ATIVA);
const TRAVADA = (desde: string | null) => ({ ativa: true, desde });

export async function estadoDaTrava(admin: SupabaseClient, userId: string, ligada: boolean = LIGADA): Promise<{ ativa: boolean; desde: string | null }> {
  if (!ligada) return { ativa: false, desde: null };
  if (!userId) {
    console.error("[trava-dinheiro] leitura sem pessoa: conta como travado");
    return TRAVADA(null);
  }
  try {
    const { data: trava, error } = await admin.from("travas_dinheiro").select("desde").eq("user_id", userId).maybeSingle();
    if (error) {
      console.error("[trava-dinheiro] leitura da trava falhou: conta como travado", error.message);
      return TRAVADA(null);
    }
    if (!trava) return { ativa: false, desde: null };
    const desde = String((trava as { desde: string }).desde);
    const [{ data: perfil, error: e1 }, { data: laudo, error: e2 }] = await Promise.all([
      admin.from("profiles").select("is_teste").eq("id", userId).maybeSingle(),
      admin.from("tenant_verifications").select("caf_result, traffic_light, valid_until, created_at").eq("tenant_id", userId).order("created_at", { ascending: false }).limit(1).maybeSingle(),
    ]);
    if (e1 || e2) {
      console.error("[trava-dinheiro] leitura do perfil ou do laudo falhou: conta como travado", (e1 ?? e2)?.message);
      return TRAVADA(desde);
    }
    const l = (laudo as (LaudoCafGravado & { created_at: string }) | null) ?? null;
    const simulavel = (perfil as { is_teste?: boolean } | null)?.is_teste === true || integracoesSimuladas();
    // A conferência da equipe (is_verified) NÃO entra: já existia antes da trava.
    const confirmada = l ? estadoIdentidadeDe(l, simulavel, new Date(), false).estado === "confirmada" : false;
    return { ativa: travaAtiva({ desde }, l ? { criadoEm: String(l.created_at), confirmada } : null), desde };
  } catch (e) {
    console.error("[trava-dinheiro] leitura lançou: conta como travado", e instanceof Error ? e.message : e);
    return TRAVADA(null);
  }
}

export async function dinheiroTravado(userId: string, ligada: boolean = LIGADA): Promise<boolean> {
  if (!ligada) return false;
  const admin = createAdminClient();
  if (!admin) {
    console.error("[trava-dinheiro] sem cliente de serviço: conta como travado");
    return true;
  }
  return (await estadoDaTrava(admin, userId, true)).ativa;
}

/** Grava (ou renova) a trava: a data passa a ser agora, e só um laudo confirmado depois dela destrava. */
export async function travarDinheiro(admin: SupabaseClient, userId: string, alertaId: string | null, ligada: boolean = LIGADA): Promise<ResultadoTrava> {
  if (!ligada) return "desligada";
  if (!userId) {
    console.error("[trava-dinheiro] trava sem pessoa: nada gravado");
    return "falhou";
  }
  try {
    const { error } = await admin.from("travas_dinheiro").upsert({ user_id: userId, desde: new Date().toISOString(), alerta_id: alertaId }, { onConflict: "user_id" });
    if (error) {
      console.error("[trava-dinheiro] gravar a trava falhou", error.message);
      return "falhou";
    }
    return "travado";
  } catch (e) {
    console.error("[trava-dinheiro] gravar a trava lançou", e instanceof Error ? e.message : e);
    return "falhou";
  }
}

/** O "Não fui eu" da lista de sessões (F1b) segue o mesmo caminho do alerta. */
export async function travarDinheiroDaSessao(userId: string | null, ligada: boolean = LIGADA): Promise<ResultadoTrava> {
  if (!ligada) return "desligada";
  if (!userId) {
    console.error("[trava-dinheiro] trava da sessão sem pessoa: nada gravado");
    return "falhou";
  }
  const admin = createAdminClient();
  if (!admin) {
    console.error("[trava-dinheiro] sem cliente de serviço: a trava não foi gravada");
    return "falhou";
  }
  return travarDinheiro(admin, userId, null, true);
}
