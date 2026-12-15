"use server";

/*
  E1458 · A. O Pix do morador — as ações que a tela chama. Cada uma confere, de novo no servidor: a chave ligada, a sessão
  e que quem pede é o INQUILINO do contrato. A cobrança real ainda não existe (a Viva não recebe o aluguel hoje; ver
  pixMoradorAtivo em src/lib/flags.ts): só no laboratório o código é simulado. Fora dele, a resposta é "indisponível".
*/
import QRCode from "qrcode";
import { pixMoradorAtivo } from "@/lib/flags";
import { integracoesSimuladas } from "@/lib/integracoes";
import { TEXTOS_PIX, type CobrancaPix } from "@/lib/pix-morador/pix";
import { resumoPixDoMorador } from "@/lib/pix-morador/servidor";
import { gerarSimulado, lerSimulado, marcarCopiadoSimulado } from "@/lib/pix-morador/simulado";

export type RespostaPix = { ok: true; cobranca: CobrancaPix | null } | { ok: false; error: string };

async function podePagar(contratoId: string): Promise<{ total: number } | null> {
  if (!pixMoradorAtivo()) return null;
  const resumo = await resumoPixDoMorador(contratoId);
  return resumo ? { total: resumo.total } : null;
}

/** O estado atual da cobrança (a tela pergunta de tempos a tempos; muda sozinha quando o banco confirma). */
export async function estadoDoPix(contratoId: string): Promise<RespostaPix> {
  const ok = await podePagar(contratoId);
  if (!ok) return { ok: false, error: TEXTOS_PIX.indisponivel };
  return { ok: true, cobranca: integracoesSimuladas() ? lerSimulado(contratoId) : null };
}

/** Gera o código (o primeiro, ou um novo depois do expirado). */
export async function gerarCodigoPix(contratoId: string): Promise<RespostaPix> {
  const ok = await podePagar(contratoId);
  if (!ok || !integracoesSimuladas()) return { ok: false, error: TEXTOS_PIX.indisponivel };
  const atual = lerSimulado(contratoId);
  if (atual?.status === "paga") return { ok: true, cobranca: atual };
  try {
    const agora = Date.now();
    const provisorio = gerarSimulado(contratoId, ok.total, agora, null);
    const qr = await QRCode.toDataURL(provisorio.payload, { margin: 0, width: 300 });
    return { ok: true, cobranca: gerarSimulado(contratoId, ok.total, agora, qr) };
  } catch {
    return { ok: false, error: TEXTOS_PIX.erro };
  }
}

/** O morador copiou o código: ao voltar, a tela abre na espera. */
export async function marcarPixCopiado(contratoId: string): Promise<RespostaPix> {
  const ok = await podePagar(contratoId);
  if (!ok || !integracoesSimuladas()) return { ok: false, error: TEXTOS_PIX.indisponivel };
  return { ok: true, cobranca: marcarCopiadoSimulado(contratoId, Date.now()) };
}
