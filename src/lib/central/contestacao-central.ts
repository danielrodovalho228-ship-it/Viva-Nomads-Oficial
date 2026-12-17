/**
 * Central da equipe, fatia 2b — Contestações (mockup central-equipe-sequencia-completa, tela 5, aprovado pelo Daniel em
 * 12/12/2026). Decidir a contestação do padrão mínimo exige o motivo (cerca 4): a tela, o servidor e o banco (0401)
 * conferem, e os dois lados leem a decisão com o motivo.
 */
import { MOTIVO_MAX, MOTIVO_MIN } from "./registo-acoes.ts";

export const TEXTO_CONTESTACAO_NOTA = "A decisão escreve-se no registo da vistoria e os dois lados a veem, com o motivo.";

export type MotivoDaDecisao = { ok: true; motivo: string } | { ok: false; erro: string };

/** O motivo da decisão: obrigatório, de 3 a 500, sem espaços nas pontas (as regras do registo de acções). */
export function validarMotivoDaDecisao(motivo: string | null | undefined): MotivoDaDecisao {
  const m = (motivo ?? "").trim();
  if (!m) return { ok: false, erro: "Escreva o motivo: os dois lados leem a decisão." };
  if (m.length < MOTIVO_MIN) return { ok: false, erro: "O motivo precisa de pelo menos 3 letras." };
  if (m.length > MOTIVO_MAX) return { ok: false, erro: "O motivo cabe em 500 caracteres." };
  return { ok: true, motivo: m };
}

/** O que o dono e o morador leem na pendência decidida. */
export function fraseDaDecisao(motivo: string | null | undefined): string | null {
  const m = (motivo ?? "").trim();
  return m ? `Decisão da Viva: ${m}` : null;
}

/** O erro do banco na decisão, em frase para a equipe. */
export function fraseDoErroDaContestacao(e: { code?: string | null; message?: string | null }): string {
  if (e.code === "P0002") return "Esta contestação já foi decidida.";
  if (e.code === "42501") return "Ninguém decide a contestação do próprio imóvel.";
  if (/motivo/i.test(e.message ?? "")) return "Escreva o motivo: os dois lados leem a decisão.";
  return "Não foi possível salvar agora.";
}
