/*
  E1349 / ORDEM-DUET-1997 — as dependências do servidor do apagar a conta, fora da ação ("use server") para serem
  testáveis com um administrador falso (e1349-ordem-1997.test.ts). Só imports relativos e de tipo: o node --test
  carrega este módulo sem o Next. A ação (src/lib/data/apagar-conta-actions.ts) liga-o ao cliente admin, ao código
  (verifyOtp num cliente sem cookies), ao e-mail (sendEmail) e à remoção das fotos (removerFotosDoAnuncio).
*/
import type { SupabaseClient } from "@supabase/supabase-js";
import { emailFinal, removerPendentes, type ApagadoNoBanco, type DepsApagar, type Pendencia } from "./apagar-conta.ts";

export type MensagemFinal = { assunto: string; html: string; texto: string };

export interface ExternosDoServidor {
  usuario: DepsApagar["usuario"];
  codigoValido: DepsApagar["codigoValido"];
  /** Envia o e-mail final; lança se falhar. */
  enviarEmail(para: string, m: MensagemFinal): Promise<void>;
  /** Remove as fotos do anúncio; devolve a mensagem de erro, ou null. */
  removerFotos(urls: string[]): Promise<string | null>;
  /** Linha de diagnóstico (nunca leva o e-mail). */
  log(linha: string): void;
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

export function mensagemFinal(): MensagemFinal {
  const e = emailFinal();
  const html = e.texto
    .split("\n\n")
    .map((p) => `<p>${p.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/\n/g, "<br>")}</p>`)
    .join("");
  return { assunto: e.assunto, html, texto: e.texto };
}

export function depsDoServidor(admin: SupabaseClient, x: ExternosDoServidor): DepsApagar {
  return {
    usuario: x.usuario,
    codigoValido: x.codigoValido,
    ehEquipe: (id) => ehEquipeNoBanco(admin, id),
    pendencias: async (id) => {
      const { data, error } = await admin.rpc("pendencias_para_apagar_conta", { alvo: id });
      if (error) throw new Error(error.message);
      return pendenciasDe(data);
    },
    apagarNoBanco: async (id) => {
      const { data, error } = await admin.rpc("apagar_conta", { alvo: id });
      if (error) throw new Error(error.message);
      const r = (data ?? {}) as { arquivos?: ApagadoNoBanco["arquivos"]; fotos_anuncio?: string[]; ja_apagada?: boolean; email_final?: boolean };
      // Conta já apagada (a repetição depois de uma falha a meio): vêm os pendentes e a marca do e-mail final.
      return { arquivos: r.arquivos ?? [], fotos: r.fotos_anuncio ?? [], jaApagada: r.ja_apagada === true, emailPendente: r.email_final === true };
    },
    enviarEmailFinal: (email) => x.enviarEmail(email, mensagemFinal()).then(
      () => true,
      () => false,
    ),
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
          removerFotos: x.removerFotos,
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
