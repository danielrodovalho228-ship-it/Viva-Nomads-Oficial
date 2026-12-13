"use server";

import { headers } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { quandoEmBrasilia } from "@/lib/seguranca/sessoes";
import { TEXTOS_ALERTA, type ResultadoTrava } from "@/lib/seguranca/aparelho-novo";
import { registrarEntradaDe } from "@/lib/seguranca/registrar-entrada-servidor";
import { estadoDaTrava, travarDinheiro } from "@/lib/seguranca/trava-dinheiro-servidor";

/*
  Segurança F2c — o alerta de aparelho novo e o caminho "Não fui eu".
  registrarEntrada (o SIGNED_IN do navegador e a entrada por código): acha a sessão ATUAL (minhas_sessoes, 0417) e
  registra a entrada pelo registrarEntradaDe (registrar-entrada-servidor.ts), com o aparelho do PEDIDO. As entradas que
  gravam a sessão no servidor (senha, social, link) registram nas próprias rotas. A escrita é pelo admin (a 0419 só
  deixa a sessão ler).
*/
export type AlertaAparelho = { id: string; aparelho: string; quando: string | null };

async function quemSouEu(): Promise<{ id: string; email: string | null; supabase: NonNullable<Awaited<ReturnType<typeof createClient>>> } | null> {
  const supabase = await createClient();
  if (!supabase) return null;
  const { data } = await supabase.auth.getUser();
  return data.user ? { id: data.user.id, email: data.user.email ?? null, supabase } : null;
}

export async function registrarEntrada(): Promise<{ ok: boolean }> {
  const quem = await quemSouEu();
  if (!quem) return { ok: false };
  const { data: sessoes, error } = await quem.supabase.rpc("minhas_sessoes");
  if (error || !Array.isArray(sessoes)) return { ok: false };
  const atual = (sessoes as { id: string; atual: boolean }[]).find((s) => s.atual === true);
  const r = await registrarEntradaDe(createAdminClient(), { userId: quem.id, email: quem.email, sessaoId: atual?.id ?? null, userAgent: (await headers()).get("user-agent") });
  return { ok: r.ok };
}

export async function meusAlertasDeAparelho(): Promise<{ ok: true; alertas: AlertaAparelho[] } | { ok: false }> {
  const quem = await quemSouEu();
  if (!quem) return { ok: false };
  const { data, error } = await quem.supabase
    .from("alertas_aparelho")
    .select("id, aparelho, criado_em")
    .eq("user_id", quem.id)
    .is("resposta", null)
    .order("criado_em", { ascending: false })
    .limit(10);
  if (error || !Array.isArray(data)) return { ok: false };
  return { ok: true, alertas: (data as { id: string; aparelho: string; criado_em: string }[]).map((a) => ({ id: a.id, aparelho: a.aparelho, quando: quandoEmBrasilia(a.criado_em) })) };
}

export async function responderAlerta({ id, resposta }: { id: string; resposta: "fui_eu" | "nao_fui_eu" }): Promise<{ ok: true; resposta: "fui_eu"; aviso: string } | { ok: true; resposta: "nao_fui_eu"; trava: ResultadoTrava } | { ok: false; erro: string }> {
  if (resposta !== "fui_eu" && resposta !== "nao_fui_eu") return { ok: false, erro: "Resposta inválida." };
  const eu = await quemSouEu();
  const admin = createAdminClient();
  if (!eu || !admin) return { ok: false, erro: "Entre de novo para responder." };
  const { data: alerta, error } = await admin
    .from("alertas_aparelho")
    .update({ resposta, respondido_em: new Date().toISOString() })
    .eq("id", id)
    .eq("user_id", eu.id)
    .is("resposta", null)
    .select("id, sessao_id")
    .maybeSingle();
  if (error || !alerta) return { ok: false, erro: "Este alerta já foi respondido ou não existe." };
  if (resposta === "nao_fui_eu") {
    // Trava desligada enquanto a verificação de identidade não está ativa ("desligada"); ligada, a falha recusa.
    const trava = await travarDinheiro(admin, eu.id, id);
    if (trava === "falhou") return { ok: false, erro: "Não foi possível parar as mudanças de dinheiro agora. Fale com a Viva." };
    // A sessão do alerta fecha (se for a deste aparelho, a função recusa: para ela há o Sair); as outras, a tela fecha.
    await eu.supabase.rpc("fechar_minha_sessao", { p_id: alerta.sessao_id });
    return { ok: true, resposta: "nao_fui_eu", trava };
  }
  return { ok: true, resposta: "fui_eu", aviso: TEXTOS_ALERTA.depoisFuiEu };
}

export async function minhaTravaDeDinheiro(): Promise<{ ativa: boolean }> {
  const quem = await quemSouEu();
  const admin = createAdminClient();
  if (!quem || !admin) return { ativa: false };
  return { ativa: (await estadoDaTrava(admin, quem.id)).ativa };
}
