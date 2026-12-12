/**
 * Central da equipe, fatia 4c — Prazos e prioridades (mockup central-equipe-sequencia-completa, tela 13, aprovado pelo
 * Daniel em 12/12/2026). Marcar um item urgente pede o motivo (cerca 4) e fica no registo de acções: a tela, o servidor
 * e o banco (0404) conferem.
 */
import { MOTIVO_MAX, MOTIVO_MIN } from "./registo-acoes.ts";

export const TEXTO_PRIORIDADES = "Estadia a decorrer e dinheiro passam à frente de tudo. O resto segue por antiguidade. Marcar um item urgente pede o motivo e fica no registo.";

export type MotivoUrgente = { ok: true; motivo: string } | { ok: false; erro: string };

const SEM_MOTIVO = "Escreva o motivo: marcar urgente fica no registo.";

export function validarMotivoUrgente(motivo: string | null | undefined): MotivoUrgente {
  const m = (motivo ?? "").trim();
  if (!m) return { ok: false, erro: SEM_MOTIVO };
  if (m.length < MOTIVO_MIN) return { ok: false, erro: "O motivo precisa de pelo menos 3 letras." };
  if (m.length > MOTIVO_MAX) return { ok: false, erro: "O motivo cabe em 500 caracteres." };
  return { ok: true, motivo: m };
}

export function fraseDoErroUrgente(e: { code?: string | null; message?: string | null }): string {
  if (e.code === "P0002") return "Chamado não encontrado.";
  if (/motivo/i.test(e.message ?? "")) return SEM_MOTIVO;
  return "Não foi possível marcar como urgente.";
}
