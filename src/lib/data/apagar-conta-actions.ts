"use server";

import crypto from "node:crypto";
import { headers } from "next/headers";
import { createClient as clienteSemCookies } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { ipHash, situacaoLimite } from "@/lib/limites";
import { integracoesSimuladas } from "@/lib/integracoes";
import { enviarCodigoPorEmail } from "@/lib/auth/codigo-por-email";
import { avaliarEnvioCodigo, mensagemEnvioCodigo, MSG_MUITOS_ENVIOS } from "@/lib/seguranca/codigo-acesso";
import { sendEmail } from "@/lib/notifications/email";
import { removerFotosDoAnuncio } from "@/lib/minimizacao/fotos-anuncio";
import {
  apagarConta,
  emailFinal,
  itemDaPendencia,
  MSG_CONTA_DA_EQUIPE,
  MSG_FALHA,
  MSG_SEM_SESSAO,
  removerPendentes,
  type ApagadoNoBanco,
  type ItemPendencia,
  type Pendencia,
  type ResultadoApagar,
} from "@/lib/conta/apagar-conta";

/*
  E1349 (ORDEM-DUET-1986) — o servidor do apagar a conta. Liga o fluxo puro (src/lib/conta/apagar-conta.ts) ao banco
  (as funções apagar_conta e pendencias_para_apagar_conta da 0385, só service_role), ao Auth, ao e-mail e ao Storage.
  O código é o MESMO envio do E1309 (o mesmo limite; no laboratório o mesmo e-mail simulado; em produção o signInWithOtp
  sem criar conta) e é conferido aqui por verifyOtp num cliente SEM cookies (a sessão da pessoa não é trocada).
  O acesso acaba pelo soft delete do Auth (deleteUser(id, true)): as sessões caem em todos os aparelhos, o código e o
  Google não chegam à conta antiga e o e-mail fica livre (prova no PR). Nunca ban, nunca apagar auth.users de vez.
  ORDEM-DUET-1992: os arquivos que não saem ficam em contas_apagadas.arquivos_pendentes (gravar_arquivos_pendentes) e
  cada falha deixa uma linha de diagnóstico; a repetição (apagar_conta de uma conta já apagada) devolve-os e conclui.
*/

type Admin = NonNullable<ReturnType<typeof createAdminClient>>;

async function quemSouEu(): Promise<{ id: string; email: string } | null> {
  const supabase = await createClient();
  if (!supabase) return null;
  const { data } = await supabase.auth.getUser();
  const u = data.user;
  return u?.id && u.email ? { id: u.id, email: u.email.toLowerCase() } : null;
}

function pendenciasDe(linhas: unknown): Pendencia[] {
  return ((linhas as { tipo: Pendencia["tipo"]; ref_id: string }[] | null) ?? []).map((l) => ({ tipo: l.tipo, refId: l.ref_id }));
}

async function ehEquipe(admin: Admin, id: string): Promise<boolean> {
  const { data, error } = await admin.from("profiles").select("role, qa_admin").eq("id", id).maybeSingle();
  // Sem conseguir ler, trata como equipe (recusa): nunca apagar às cegas.
  if (error) return true;
  const p = data as { role?: string | null; qa_admin?: boolean | null } | null;
  return p?.role === "admin" || p?.qa_admin === true;
}

export type SituacaoApagar =
  | { estado: "sem_sessao" }
  | { estado: "equipe"; mensagem: string }
  | { estado: "pendencias"; itens: ItemPendencia[] }
  | { estado: "pode" }
  | { estado: "falhou" };

/** O que a tela mostra antes de confirmar: a conta da equipe, as pendências (§2) ou o caminho livre. */
export async function situacaoParaApagar(): Promise<SituacaoApagar> {
  const eu = await quemSouEu();
  if (!eu) return { estado: "sem_sessao" };
  const admin = createAdminClient();
  if (!admin) return { estado: "falhou" };
  if (await ehEquipe(admin, eu.id)) return { estado: "equipe", mensagem: MSG_CONTA_DA_EQUIPE };
  const { data, error } = await admin.rpc("pendencias_para_apagar_conta", { alvo: eu.id });
  if (error) return { estado: "falhou" };
  const pend = pendenciasDe(data);
  return pend.length ? { estado: "pendencias", itens: pend.map(itemDaPendencia) } : { estado: "pode" };
}

/** Envia o código novo para o e-mail da conta (o mesmo envio e o mesmo limite do E1309). */
export async function enviarCodigoParaApagar(): Promise<{ ok: boolean; erro?: string }> {
  const eu = await quemSouEu();
  if (!eu) return { ok: false, erro: MSG_SEM_SESSAO };
  const emailHash = crypto.createHash("sha256").update(`codigo:${eu.email}`).digest("hex").slice(0, 32);
  const ip = ipHash(new Request("http://localhost", { headers: await headers() }));
  if (!(await avaliarEnvioCodigo(emailHash, ip, situacaoLimite))) return { ok: false, erro: MSG_MUITOS_ENVIOS };
  if (integracoesSimuladas()) {
    const admin = createAdminClient();
    if (!admin) return { ok: false, erro: "Não foi possível enviar o código agora." };
    return (await enviarCodigoPorEmail(admin, eu.email, false, eu.id)) ? { ok: true } : { ok: false, erro: "Não foi possível enviar o código agora." };
  }
  const anon = clienteDoCodigo();
  if (!anon) return { ok: false, erro: "Não foi possível enviar o código agora." };
  const { error } = await anon.auth.signInWithOtp({ email: eu.email, options: { shouldCreateUser: false } });
  const msg = error ? (mensagemEnvioCodigo(error.message || "") ?? "Não foi possível enviar o código agora.") : null;
  return msg ? { ok: false, erro: msg } : { ok: true };
}

/** Um cliente do Supabase sem cookies e sem sessão guardada: conferir o código não troca a sessão de ninguém. */
function clienteDoCodigo() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const chave = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !chave) return null;
  return clienteSemCookies(url, chave, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } });
}

/** Apagar a conta: APAGAR + o código novo. Tudo pela ordem do fluxo puro. */
export async function apagarMinhaConta(entrada: { palavra: string; codigo: string }): Promise<ResultadoApagar> {
  const admin = createAdminClient();
  if (!admin) return { ok: false, erro: MSG_FALHA };
  return apagarConta(
    {
      usuario: quemSouEu,
      codigoValido: async (email, codigo) => {
        const anon = clienteDoCodigo();
        if (!anon) return null;
        const { data, error } = await anon.auth.verifyOtp({ email, token: codigo, type: "email" });
        const id = error ? null : (data.user?.id ?? null);
        // A sessão nova que o código abriu não fica: sai já (as outras caem com a conta).
        if (data.session) await anon.auth.signOut({ scope: "local" }).catch(() => undefined);
        return id;
      },
      ehEquipe: (id) => ehEquipe(admin, id),
      pendencias: async (id) => {
        const { data, error } = await admin.rpc("pendencias_para_apagar_conta", { alvo: id });
        if (error) throw new Error(error.message);
        return pendenciasDe(data);
      },
      apagarNoBanco: async (id) => {
        const { data, error } = await admin.rpc("apagar_conta", { alvo: id });
        if (error) throw new Error(error.message);
        const r = (data ?? {}) as { arquivos?: ApagadoNoBanco["arquivos"]; fotos_anuncio?: string[]; ja_apagada?: boolean; email_final?: boolean };
        // Conta já apagada (a repetição depois de uma falha a meio): vêm os arquivos pendentes; segue para concluir.
        return { arquivos: r.arquivos ?? [], fotos: r.fotos_anuncio ?? [], jaApagada: r.ja_apagada === true, emailPendente: r.email_final === true };
      },
      enviarEmailFinal: async (email) => {
        const e = emailFinal();
        const html = e.texto
          .split("\n\n")
          .map((p) => `<p>${p.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/\n/g, "<br>")}</p>`)
          .join("");
        return sendEmail({ to: email, subject: e.assunto, html, text: e.texto }).then(
          () => true,
          () => false,
        );
      },
      encerrarAcesso: async (id) => {
        // O e-mail sai do perfil antes do Auth: se o Auth falhar, a sessão ainda vive e a repetição conclui.
        const perfil = await admin.from("profiles").update({ email: null }).eq("id", id);
        if (perfil.error) throw new Error(perfil.error.message);
        const { error } = await admin.auth.admin.deleteUser(id, true);
        if (error && !/not.?found/i.test(error.message)) throw new Error(error.message);
      },
      removerArquivos: (r) =>
        removerPendentes(
          {
            remover: async (bucket, caminhos) => (await admin.storage.from(bucket).remove(caminhos)).error?.message ?? null,
            removerFotos: async (urls) => (await removerFotosDoAnuncio(admin, urls)).erro,
          },
          r,
          (linha) => console.error(linha),
        ),
      gravarPendentes: async (id, r) => {
        const pendentes = { arquivos: r.arquivos, fotos: r.fotos, email_final: r.emailFinal };
        const { error } = await admin.rpc("gravar_arquivos_pendentes", { alvo: id, pendentes });
        if (error) throw new Error(error.message);
      },
    },
    entrada,
  );
}
