"use server";

import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { sendEmail } from "@/lib/notifications/email";
import { htmlDoTexto } from "@/lib/conta/apagar-conta-servidor";
import { aparelhoDoUserAgent, quandoEmBrasilia } from "@/lib/seguranca/sessoes";
import { decidirEntrada, emailAparelhoNovo, TEXTOS_ALERTA, type ResultadoTrava } from "@/lib/seguranca/aparelho-novo";
import { estadoDaTrava, travarDinheiro } from "@/lib/seguranca/trava-dinheiro-servidor";

/*
  Segurança F2c — o alerta de aparelho novo e o caminho "Não fui eu".
  registrarEntrada (chamada no login): lê a sessão ATUAL (minhas_sessoes, 0417), tira o rótulo do aparelho e compara com
  os que a conta já usou. Primeiro aparelho: só guarda. Aparelho novo: guarda, cria o alerta (um por sessão) e manda o
  e-mail. A escrita é pelo admin (a 0419 só deixa a sessão ler).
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
  const admin = createAdminClient();
  if (!quem || !admin) return { ok: false };
  const { data: sessoes, error } = await quem.supabase.rpc("minhas_sessoes");
  if (error || !Array.isArray(sessoes)) return { ok: false };
  const atual = (sessoes as { id: string; user_agent: string | null; atual: boolean; criada_em: string }[]).find((s) => s.atual);
  if (!atual) return { ok: false };
  const aparelho = aparelhoDoUserAgent(atual.user_agent);
  const { data: conhecidos, error: e2 } = await admin.from("aparelhos_conhecidos").select("aparelho").eq("user_id", quem.id);
  if (e2) return { ok: false };
  const decisao = decidirEntrada(((conhecidos ?? []) as { aparelho: string }[]).map((c) => c.aparelho), aparelho);
  const agora = new Date().toISOString();
  await admin.from("aparelhos_conhecidos").upsert({ user_id: quem.id, aparelho, ultimo_em: agora }, { onConflict: "user_id,aparelho" });
  if (decisao === "novo") {
    const { data: criado } = await admin
      .from("alertas_aparelho")
      .upsert({ user_id: quem.id, sessao_id: atual.id, aparelho }, { onConflict: "user_id,sessao_id", ignoreDuplicates: true })
      .select("id");
    // E-mail só quando o alerta nasceu agora (a mesma sessão não alerta duas vezes).
    if (quem.email && Array.isArray(criado) && criado.length > 0) {
      const m = emailAparelhoNovo(aparelho, quandoEmBrasilia(atual.criada_em) ?? quandoEmBrasilia(agora) ?? "");
      await sendEmail({ to: quem.email, subject: m.assunto, html: htmlDoTexto(m.texto), text: m.texto }).catch(() => undefined);
    }
  }
  return { ok: true };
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
