/*
  E1349 / ORDEM-DUET-1997 — as dependências do servidor do apagar a conta, fora da ação ("use server") para serem
  testáveis com um administrador falso (e1349-ordem-1997.test.ts). Só imports relativos e de tipo: o node --test
  carrega este módulo sem o Next. A ação (src/lib/data/apagar-conta-actions.ts) só lhe passa os primitivos: o cliente
  admin, o cliente do código (sem cookies), o sendEmail e o log. ORDEM-DUET-2002 (W1–W3): as três ligações que viviam
  na ação — conferir o código e largar a sessão que ele abriu, enviar o e-mail final lendo o { error } do sendEmail e
  remover as fotos devolvendo o erro — vivem aqui, testadas (e1349-ordem-2002.test.ts).
*/
import type { SupabaseClient } from "@supabase/supabase-js";
import { removerFotosDoAnuncio } from "../minimizacao/remover-fotos.ts";
import { emailFinal, removerPendentes, type ApagadoNoBanco, type DepsApagar, type Pendencia } from "./apagar-conta.ts";

export type MensagemFinal = { assunto: string; html: string; texto: string };

/** O pedaço do cliente do Supabase (sem cookies) que confere o código. */
export interface ClienteDoCodigo {
  auth: {
    verifyOtp(a: { email: string; token: string; type: "email" }): Promise<{
      data: { user: { id: string } | null; session: unknown | null };
      error: { message: string } | null;
    }>;
    signOut(o: { scope: "local" }): Promise<unknown>;
  };
}

/** O envio de e-mail (o sendEmail): devolve { error } quando falha, não lança. */
export type EnviarEmail = (m: { to: string; subject: string; html: string; text: string }) => Promise<{ error?: string; id?: string; demo?: boolean }>;

export interface ExternosDoServidor {
  usuario: DepsApagar["usuario"];
  /** Um cliente sem cookies e sem sessão guardada (conferir o código não troca a sessão de ninguém), ou null. */
  clienteDoCodigo(): ClienteDoCodigo | null;
  enviarEmail: EnviarEmail;
  /** Linha de diagnóstico (nunca leva o e-mail). */
  log(linha: string): void;
}

/** W3: confere o código; a sessão nova que ele abriu sai já (as outras caem com a conta). */
export function codigoValidoPeloCliente(criar: () => ClienteDoCodigo | null): DepsApagar["codigoValido"] {
  return async (email, codigo) => {
    const anon = criar();
    if (!anon) return null;
    const { data, error } = await anon.auth.verifyOtp({ email, token: codigo, type: "email" });
    if (data?.session) await anon.auth.signOut({ scope: "local" }).catch(() => undefined);
    return error ? null : (data?.user?.id ?? null);
  };
}

/** W2: o e-mail final; o { error } do sendEmail (e um lançamento) contam como falha. */
export function enviarEmailFinalPor(enviar: EnviarEmail): DepsApagar["enviarEmailFinal"] {
  return async (email) => {
    const m = mensagemFinal();
    try {
      const r = await enviar({ to: email, subject: m.assunto, html: m.html, text: m.texto });
      return !r?.error;
    } catch {
      return false;
    }
  };
}

/** W1: remove as fotos do anúncio; devolve a mensagem de erro, ou null. */
export function removerFotosPeloAdmin(admin: SupabaseClient): (urls: string[]) => Promise<string | null> {
  return async (urls) => (await removerFotosDoAnuncio(admin, urls)).erro;
}

export function pendenciasDe(linhas: unknown): Pendencia[] {
  return ((linhas as { tipo: Pendencia["tipo"]; ref_id: string }[] | null) ?? []).map((l) => ({ tipo: l.tipo, refId: l.ref_id }));
}

export async function ehEquipeNoBanco(admin: SupabaseClient, id: string): Promise<boolean> {
  const { data, error } = await admin.from("profiles").select("role, qa_admin").eq("id", id).maybeSingle();
  // Sem conseguir ler, trata como equipe (recusa): nunca apagar às cegas.
  if (error) return true;
  const p = data as { role?: string | null; qa_admin?: boolean | null } | null;
  return p?.role === "admin" || p?.qa_admin === true;
}

/** V30: o texto em parágrafos HTML, com o & e o sinal de menor escapados. */
export function htmlDoTexto(texto: string): string {
  return texto
    .split("\n\n")
    .map((p) => `<p>${p.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/\n/g, "<br>")}</p>`)
    .join("");
}

export function mensagemFinal(): MensagemFinal {
  const e = emailFinal();
  return { assunto: e.assunto, html: htmlDoTexto(e.texto), texto: e.texto };
}

export function depsDoServidor(admin: SupabaseClient, x: ExternosDoServidor): DepsApagar {
  return {
    usuario: x.usuario,
    codigoValido: codigoValidoPeloCliente(x.clienteDoCodigo),
    ehEquipe: (id) => ehEquipeNoBanco(admin, id),
    pendencias: async (id) => {
      const { data, error } = await admin.rpc("pendencias_para_apagar_conta", { alvo: id });
      if (error) throw new Error(error.message);
      return pendenciasDe(data);
    },
    apagarNoBanco: async (id, motivo) => {
      // E1352: o motivo vai na MESMA chamada (o contador soma dentro da transação do apagar_conta).
      const { data, error } = await admin.rpc("apagar_conta", { alvo: id, p_motivo: motivo });
      if (error) throw new Error(error.message);
      const r = (data ?? {}) as { arquivos?: ApagadoNoBanco["arquivos"]; fotos_anuncio?: string[]; ja_apagada?: boolean; email_final?: boolean };
      // Conta já apagada (a repetição depois de uma falha a meio): vêm os pendentes e a marca do e-mail final.
      return { arquivos: r.arquivos ?? [], fotos: r.fotos_anuncio ?? [], jaApagada: r.ja_apagada === true, emailPendente: r.email_final === true };
    },
    enviarEmailFinal: enviarEmailFinalPor(x.enviarEmail),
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
          removerFotos: removerFotosPeloAdmin(admin),
        },
        r,
        x.log,
      ),
    gravarPendentes: async (id, r) => {
      const pendentes = { arquivos: r.arquivos, fotos: r.fotos, email_final: r.emailFinal };
      const { error } = await admin.rpc("gravar_arquivos_pendentes", { alvo: id, pendentes });
      if (error) throw new Error(error.message);
    },
  };
}
