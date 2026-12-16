/*
  E-mail transacional (Resend). Sem RESEND_API_KEY, opera em modo demonstração
  (apenas registra no console/retorno). Docs: https://resend.com/docs
*/
import { integracoesSimuladas, registrarSimulado } from "../integracoes.ts";
import { type EmailParaCaixa } from "./caixa-teste.ts";
import { comMarca } from "./assuntos.ts";
import { remetenteDoEnvio } from "./remetente.ts";
import { comCascaUnica } from "./modelo-email.ts";
import { SITE_URL } from "../site.ts";

export function isEmailConfigured() {
  return !!process.env.RESEND_API_KEY && !integracoesSimuladas();
}

export interface EmailResult {
  demo: boolean;
  id?: string;
  error?: string;
  /** true quando capturado no outbox de teste (nada saiu para a rede). */
  captured?: boolean;
}

/**
 * Captura de e-mail para testes (E2E). Com EMAIL_TEST_OUTBOX definido, o envio
 * é curto-circuitado e a mensagem é anexada (JSONL) ao arquivo apontado — nada
 * é enviado para endereços reais. Só ativa fora de produção, como salvaguarda.
 */
async function captureToOutbox(
  outbox: string,
  params: { to: string; subject: string; html: string; text?: string },
): Promise<void> {
  const { appendFile } = await import("node:fs/promises");
  const line =
    JSON.stringify({
      to: params.to,
      subject: params.subject,
      text: params.text ?? "",
      // gravamos só um trecho do HTML — o suficiente para asserção, sem ruído.
      htmlLen: params.html.length,
    }) + "\n";
  await appendFile(outbox, line, "utf8");
}

/** List-Unsubscribe (e o -Post do one-click, quando há a URL assinada). Sem nenhuma das duas, nada. */
export function cabecalhosDescadastro(p: { gerenciarAvisosUrl?: string; descadastroUmCliqueUrl?: string }): { headers?: Record<string, string> } {
  const alvos = [p.descadastroUmCliqueUrl, p.gerenciarAvisosUrl].filter((u): u is string => !!u).map((u) => `<${u}>`);
  if (!alvos.length) return {};
  return {
    headers: {
      "List-Unsubscribe": alvos.join(", "),
      ...(p.descadastroUmCliqueUrl ? { "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" } : {}),
    },
  };
}

export async function sendEmail(params: {
  to: string;
  subject: string;
  html: string;
  /** Versão texto puro (multipart). Melhora entregabilidade e acessibilidade. */
  text?: string;
  /** Anexos (ex.: o PDF do recibo). Conteúdo em base64. */
  attachments?: { filename: string; content: string }[];
  /**
   * E-mail INTERNO (avisos do Moacir ao Daniel, pedidos de contato de carteiras/B2B, alertas da equipe): mantém `from`,
   * `replyTo` e o assunto como vieram. Sem isto, o e-mail é de cliente: remetente único e assunto com a marca.
   */
  interno?: boolean;
  /** Remetente de e-mail interno (ignorado em e-mail de cliente). */
  from?: string;
  /** Resposta de e-mail interno (ignorado em e-mail de cliente, que responde ao suporte). */
  replyTo?: string;
  /** Aviso (não segurança/documento): cabeçalho List-Unsubscribe com "Gerenciar avisos". */
  gerenciarAvisosUrl?: string;
  /**
   * E264-B: descadastro de UM clique (RFC 8058) — URL https assinada que desliga a categoria sem login. Vai no
   * List-Unsubscribe (antes do "Gerenciar avisos") com List-Unsubscribe-Post: List-Unsubscribe=One-Click.
   */
  descadastroUmCliqueUrl?: string;
  /** Arquivo da imagem de cabeçalho (ex.: "documentos.jpg") — só para a caixa de teste conferir. */
  imagem?: string;
  /** Evento para a caixa de e-mails de teste (ex.: "recibo_emitido", "termo_devolucao"). Padrão: "email". */
  evento?: string;
  /** Quem recebe, quando já se sabe (acha a conta de teste sem procurar pelo e-mail). */
  usuarioId?: string;
}): Promise<EmailResult> {
  // Cliente: remetente único e assunto com a marca (rota rápida "e-mails profissionais", itens 1 e 2).
  const rem = remetenteDoEnvio({ interno: params.interno, from: params.from, replyTo: params.replyTo, resendFrom: process.env.RESEND_FROM });
  // E1416 (15/12): todo e-mail sai na casca única do Modelo 1 — o fragmento solto entra nela; o que já vem nela passa igual.
  params = { ...params, subject: params.interno ? params.subject : comMarca(params.subject), html: comCascaUnica(params.html, SITE_URL) };
  const outbox = process.env.EMAIL_TEST_OUTBOX;
  if (outbox && process.env.NODE_ENV !== "production") {
    await captureToOutbox(outbox, params);
    return { demo: true, captured: true };
  }

  // Laboratório com o Resend falso (LAB_RESEND_URL, só com INTEGRACOES_SIMULADAS=on — nunca em produção): o envio
  // continua registrado no LAB_OUTBOX e também passa por um servidor que confere o formato como o Resend e devolve
  // um id, para o teste provar "enviado com resend_id" e o caminho de erro (scripts/lab/resend-falso.mjs).
  const resendFalso = integracoesSimuladas() ? process.env.LAB_RESEND_URL : undefined;

  if (!isEmailConfigured()) {
    // Laboratório: o corpo vai em texto puro (sem tags) para os testes conferirem o conteúdo; o destino de cada botão
    // ou link fica entre parênteses ("Conferir autenticidade (https://…/conferir/…)"), senão o teste não o veria.
    const corpo = params.html
      .replace(/<a\b[^>]*\bhref="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gi, (_m, href: string, rotulo: string) => `${rotulo} (${href}) `)
      .replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim().slice(0, 4000);
    await registrarSimulado("email", { para: params.to, de: rem.from, assunto: params.subject, anexos: params.attachments?.length ?? 0, imagem: params.imagem ?? null, corpo });
    if (!resendFalso) {
      // E1398 (ORDEM-DUET-2318): o envio externo nem é tentado (serviço não configurado, como no site de testes) — a
      // conta de teste recebe na mesma o e-mail na caixa de teste dela (Conta › Ajuda), senão o código de assinatura
      // (15 minutos) não chegava a ninguém. A regra é a única de sempre: só conta is_teste; conta real nada grava.
      await capturarNaCaixaTeste(paraCaixaTeste(params, rem.from));
      return { demo: true };
    }
  }

  const corpo = JSON.stringify({
    from: rem.from,
    ...(rem.replyTo ? { reply_to: rem.replyTo } : {}),
    ...cabecalhosDescadastro(params),
    to: params.to,
    subject: params.subject,
    html: params.html,
    ...(params.text ? { text: params.text } : {}),
    ...(params.attachments?.length ? { attachments: params.attachments } : {}),
  });
  const url = resendFalso ? `${resendFalso.replace(/\/$/, "")}/emails` : "https://api.resend.com/emails";
  const chave = resendFalso ? "re_lab" : process.env.RESEND_API_KEY;

  // O Resend aceita 2 pedidos por segundo por conta. O recibo sai logo depois dos avisos da confirmação (as mesmas
  // duas caixas, no mesmo segundo): a recusa 429 era descartada e o recibo não chegava. Agora o 429 espera e tenta de
  // novo (até 3 vezes), e qualquer outra recusa volta com o motivo do Resend.
  for (let tentativa = 1; ; tentativa++) {
    let res: Response;
    try {
      res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${chave}` }, body: corpo });
    } catch (e) {
      const error = `Resend sem resposta: ${semDadosPessoais(e instanceof Error ? e.message : String(e))}`;
      console.error("[email] falhou:", error);
      return { demo: false, error };
    }
    if (res.ok) {
      const data = (await res.json().catch(() => ({}))) as { id?: string };
      if (!data.id) {
        console.error("[email] Resend respondeu sem id");
        return { demo: false, error: `Resend ${res.status}: resposta sem id` };
      }
      // Caixa de e-mails de teste (complemento do #880): TODO e-mail aceito passa por aqui, então a captura é uma só,
      // para qualquer remetente (notify, recibo, comprovante, termo, código de assinatura, conta…). Só conta is_teste;
      // conta real nunca é gravada. Do anexo vai só o nome do arquivo, nunca o conteúdo.
      await capturarNaCaixaTeste(paraCaixaTeste(params, rem.from));
      return { demo: false, id: data.id };
    }
    if (res.status === 429 && tentativa < 3) {
      const espera = Math.min(5, Math.max(1, Number(res.headers.get("retry-after")) || tentativa)) * 1000;
      await new Promise((r) => setTimeout(r, espera));
      continue;
    }
    const error = erroResend(res.status, await res.text().catch(() => ""));
    console.error("[email] recusado:", error);
    return { demo: false, error };
  }
}

export const EVENTO_PADRAO_CAIXA = "email";

const textoDoHtml = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();

/** O que vai para a caixa de teste, igual nos dois caminhos (envio aceite; envio não tentado). Do anexo, só o nome. */
function paraCaixaTeste(
  params: { evento?: string; subject: string; text?: string; html: string; to: string; imagem?: string; usuarioId?: string; attachments?: { filename: string }[] },
  remetente: string,
): EmailParaCaixa {
  return {
    evento: params.evento?.trim() || EVENTO_PADRAO_CAIXA,
    assunto: params.subject,
    texto: params.text ?? textoDoHtml(params.html),
    para: params.to,
    remetente,
    imagem: params.imagem,
    usuarioId: params.usuarioId,
    anexos: params.attachments?.map((a) => a.filename),
    // E435: a versão HTML também vai para a caixa (sem links com token de acesso).
    html: params.html,
  };
}

type GuardaCaixa = (p: EmailParaCaixa) => Promise<boolean>;
let guardaDeTeste: GuardaCaixa | null = null;

/** Só para testes unitários: troca o gravador da caixa de teste (por um com cliente falso). null volta ao real. */
export function definirGuardaCaixaTeste(fn: GuardaCaixa | null): void {
  guardaDeTeste = fn;
}

/** Nunca derruba o envio: a caixa de teste é best-effort. */
async function capturarNaCaixaTeste(p: EmailParaCaixa): Promise<void> {
  try {
    if (guardaDeTeste) {
      await guardaDeTeste(p);
      return;
    }
    const { guardarSeContaDeTeste } = await import("./caixa-teste-servidor");
    await guardarSeContaDeTeste(p);
  } catch {
    /* a caixa de teste nunca afeta o envio real */
  }
}

/** Tira endereços de e-mail e números longos (telefone, CPF) de uma mensagem antes de ir para o log ou a fila. */
export function semDadosPessoais(s: string): string {
  return s
    .replace(/[^\s@<>"'(),;:]+@[^\s@<>"'(),;:]+/g, "[e-mail]")
    .replace(/\(?\d[\d.\-\s()/]{8,}\d/g, "[número]")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * O corpo do erro do Resend ({ statusCode, message, name }) vira "Resend 422: validation_error: …", sem dados
 * pessoais e curto o bastante para a fila (o motivo cabe em 300 caracteres).
 */
export function erroResend(status: number, corpo: string): string {
  let nome = "";
  let mensagem = corpo;
  try {
    const j = JSON.parse(corpo) as { name?: unknown; message?: unknown };
    nome = typeof j.name === "string" ? j.name : "";
    mensagem = typeof j.message === "string" ? j.message : "";
  } catch {
    /* corpo que não é JSON vai como texto */
  }
  const detalhe = semDadosPessoais([nome, mensagem].filter(Boolean).join(": ")).slice(0, 200);
  return `Resend ${status}${detalhe ? `: ${detalhe}` : ""}`;
}
