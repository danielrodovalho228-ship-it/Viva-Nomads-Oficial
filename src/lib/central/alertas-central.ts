/**
 * Central da equipe, fatia 4a — Saúde e alertas (mockup central-equipe-sequencia-completa, tela 8, aprovado pelo Daniel
 * em 12/12/2026). Um alerta aberto fica na Saúde e no Início até alguém da equipe o fechar com a resolução escrita
 * (cerca 4): a tela, o servidor e o banco (0403) conferem, e o fecho fica no registo de acções.
 */
import { MOTIVO_MAX, MOTIVO_MIN } from "./registo-acoes.ts";
import { dataBRT } from "../datas-brasilia.ts";

export const TEXTO_SAUDE_CONTEXTO = "O estado da casa, sem ser preciso ir procurar.";
export const TEXTO_ALERTAS_NOTA = "Quando um alerta abre, ele fica aqui e no Início da Central até alguém o fechar com a resolução escrita.";

export type Resolucao = { ok: true; resolucao: string } | { ok: false; erro: string };

const SEM_RESOLUCAO = "Escreva a resolução: o alerta só fecha com ela.";

/** A resolução: obrigatória, de 3 a 500, sem espaços nas pontas (as regras do motivo no registo de acções). */
export function validarResolucao(texto: string | null | undefined): Resolucao {
  const t = (texto ?? "").trim();
  if (!t) return { ok: false, erro: SEM_RESOLUCAO };
  if (t.length < MOTIVO_MIN) return { ok: false, erro: "A resolução precisa de pelo menos 3 letras." };
  if (t.length > MOTIVO_MAX) return { ok: false, erro: "A resolução cabe em 500 caracteres." };
  return { ok: true, resolucao: t };
}

/** Uma origem por execução da cópia: a mesma falha não abre dois alertas. */
export function origemDaCopia(execucaoId: string): string {
  return `backup_copia:${execucaoId}`;
}

/** "A cópia de segurança de 11/12 falhou" (o dia da cópia no calendário de Brasília). */
export function tituloDaCopiaFalhada(inicio: string): string {
  return `A cópia de segurança de ${dataBRT(inicio).slice(0, 5)} falhou`;
}

/** O erro do banco ao fechar, em frase para a equipe. */
export function fraseDoErroDoAlerta(e: { code?: string | null; message?: string | null }): string {
  if (e.code === "P0002") return "Este alerta já foi fechado.";
  if (/motivo|resolucao/i.test(e.message ?? "")) return SEM_RESOLUCAO;
  return "Não foi possível fechar agora.";
}
