/*
  Editor de anúncio — etapas. Assistente em 10 passos, na ordem do E1436 (mockups e1436-cadastro-completo, 11/12):
  0 Tipo · 1 Endereço · 2 Fotos · 3 Detalhes e comodidades · 4 Regras · 5 Preço · 6 Disponibilidade · 7 Título e
  descrição · 8 Documentos e confiança · 9 Revise e publique. (Antes: a ordem do Cadastro v2, versão 5 do rascunho; os
  6 passos do Prompt 43, versão 4.)
  Voltar e pular para etapas JÁ VISITADAS é livre; avançar para uma etapa nova só pelo "Continuar" (que valida).
  A etapa mais avançada fica no rascunho, para a retomada não travar o que a pessoa já tinha percorrido.
  Rascunhos das ordens antigas (7 etapas) abrem na PRIMEIRA etapa ainda incompleta. PURO.
*/
import { MIN_FOTOS } from "./anuncio/prontidao.ts";
import { ETAPA } from "./anuncio/etapas-ids.ts";

export const ETAPAS = ["tipo", "endereco", "fotos", "detalhes", "regras", "preco", "disponibilidade", "descricao", "documentos", "revisao"] as const;
export type Etapa = (typeof ETAPAS)[number];

/** Ordem das etapas (os IDs já seguem a ordem). */
export const ORDEM_ETAPAS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9] as const;
export const ULTIMA_ETAPA = ORDEM_ETAPAS.length - 1;
/** Versão da ordem gravada no rascunho: 6 = a ordem do E1436 (5 = 10 passos do Cadastro v2; 4 = 6 passos; 3 = 5 etapas; 1 e 2 = 7 etapas). */
export const VERSAO_ORDEM_ETAPAS = 6;
/**
 * E1436: rascunho da ordem do Cadastro v2 (versão 5) — 0 Tipo, 1 Fotos, 2 Endereço, 3 Detalhes, 4 Comodidades, 5 Regras,
 * 6 Título e descrição, 7 Preço, 8 Disponibilidade, 9 Revisão — na posição da MESMA etapa na ordem nova. As comodidades
 * moram dentro dos Detalhes.
 */
export const DE_V5_PARA_E1436: Record<number, number> = {
  0: ETAPA.tipo,
  1: ETAPA.fotos,
  2: ETAPA.endereco,
  3: ETAPA.detalhes,
  4: ETAPA.comodidades,
  5: ETAPA.regras,
  6: ETAPA.descricao,
  7: ETAPA.preco,
  8: ETAPA.disponibilidade,
  9: ETAPA.revisao,
};
/**
 * A etapa mais avançada de um rascunho da versão 5, na ordem nova: a maior posição até à qual TODAS as etapas já foram
 * percorridas (quem chegou ao Título passou pelas Regras, mas não pelo Preço nem pelas Datas, que agora vêm antes). Os
 * Documentos (etapa nova) contam como percorridos por quem chegou à Revisão, onde eles moravam.
 */
function posMaxDaV5(maxAntiga: number): number {
  const percorridas = new Set<number>();
  for (let i = 0; i <= maxAntiga; i++) if (i in DE_V5_PARA_E1436) percorridas.add(DE_V5_PARA_E1436[i]);
  if (maxAntiga >= 9) percorridas.add(ETAPA.documentos);
  let k = -1;
  while (percorridas.has(k + 1)) k++;
  return Math.max(0, k);
}
/** Rascunho dos 6 passos (versão 4): Endereço e dados, Tipo e quartos, Fotos, Comodidades, Regras/valores, Revisar. */
export const DE_6_PARA_10: Record<number, number> = { 0: ETAPA.endereco, 1: ETAPA.detalhes, 2: ETAPA.fotos, 3: ETAPA.comodidades, 4: ETAPA.regras, 5: ETAPA.revisao };
/** Rascunho da ordem de 5 etapas (versão 3): Onde fica, Fotos, O que encontramos, Preço, Revisar. */
export const DE_5_PARA_10: Record<number, number> = { 0: ETAPA.endereco, 1: ETAPA.fotos, 2: ETAPA.detalhes, 3: ETAPA.preco, 4: ETAPA.revisao };

export function etapaMaisAvancada(anterior: number, ...atuais: number[]): number {
  return Math.max(anterior, ...atuais.filter((n) => Number.isFinite(n)));
}

export function etapaLiberada(i: number, atual: number, maisAvancada: number): boolean {
  return i <= Math.max(atual, maisAvancada);
}

/** Lê a etapa mais avançada de um rascunho salvo (antigos não têm: vale a etapa atual). */
export function etapaMaxDoRascunho(d: { step?: unknown; etapaMax?: unknown }, ultima: number): number {
  const n = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? Math.min(ultima, Math.max(0, Math.round(v))) : 0);
  return Math.max(n(d.step), n(d.etapaMax));
}

/** Posição de uma etapa (= o próprio ID); id desconhecido cai na primeira. */
export function posicaoDaEtapa(id: number): number {
  return (ORDEM_ETAPAS as readonly number[]).includes(id) ? id : 0;
}

/** ID da etapa numa posição (limitada ao intervalo válido). */
export function etapaNaPosicao(pos: number): number {
  return Math.min(ULTIMA_ETAPA, Math.max(0, Math.round(Number.isFinite(pos) ? pos : 0)));
}

/** O que um rascunho tem preenchido — para achar a primeira etapa ainda incompleta. */
export interface CamposRascunho {
  street?: unknown;
  neighborhood?: unknown;
  city?: unknown;
  photos?: unknown;
  bathrooms?: unknown;
  areaM2?: unknown;
  maxGuests?: unknown;
  title?: unknown;
  monthlyPrice?: unknown;
  garantias?: unknown;
}

const txt = (v: unknown) => (typeof v === "string" ? v.trim() : "");
const num = (v: unknown) => Number(typeof v === "string" || typeof v === "number" ? v : 0) || 0;

/** Primeira etapa ainda incompleta de um rascunho, na ordem dos 10 passos (Revise e publique quando está tudo preenchido). */
export function primeiraEtapaIncompleta(d: CamposRascunho): number {
  // E1436: o endereço vem antes das fotos, e o preço antes do título.
  if (!txt(d.street) || !txt(d.neighborhood) || !txt(d.city)) return ETAPA.endereco;
  if (!Array.isArray(d.photos) || d.photos.length < MIN_FOTOS) return ETAPA.fotos;
  if (num(d.bathrooms) < 1 || num(d.areaM2) <= 0 || num(d.maxGuests) < 1) return ETAPA.detalhes;
  const garantia = !!d.garantias && typeof d.garantias === "object" && Object.values(d.garantias as Record<string, unknown>).some(Boolean);
  if (num(d.monthlyPrice) <= 0 || !garantia) return ETAPA.preco;
  if (txt(d.title).length < 3) return ETAPA.descricao;
  return ETAPA.revisao;
}

/**
 * Etapa (ID) de um rascunho: na ordem atual vale a gravada; nos 6 passos e nas 5 etapas, a mesma etapa nos 10 passos;
 * nas mais antigas, a primeira etapa incompleta. Os CAMPOS do rascunho não dependem da ordem: nenhum se perde na troca.
 */
export function etapaDoRascunho(d: CamposRascunho & { step?: unknown; ordemEtapas?: unknown }): number {
  const s = d.step;
  const id = typeof s === "number" && Number.isFinite(s) ? Math.round(s) : null;
  if (d.ordemEtapas === 5) return id !== null && id in DE_V5_PARA_E1436 ? DE_V5_PARA_E1436[id] : primeiraEtapaIncompleta(d);
  if (d.ordemEtapas === 4) return id !== null && id in DE_6_PARA_10 ? DE_6_PARA_10[id] : primeiraEtapaIncompleta(d);
  if (d.ordemEtapas === 3) return id !== null && id in DE_5_PARA_10 ? DE_5_PARA_10[id] : primeiraEtapaIncompleta(d);
  if (d.ordemEtapas !== VERSAO_ORDEM_ETAPAS) return primeiraEtapaIncompleta(d);
  if (id === null) return 0;
  return (ORDEM_ETAPAS as readonly number[]).includes(id) ? id : 0;
}

/** Posição mais avançada já visitada. Rascunho antigo: a etapa em que ele reabre (a primeira incompleta). */
export function posMaxDoRascunho(d: CamposRascunho & { step?: unknown; etapaMax?: unknown; ordemEtapas?: unknown }): number {
  const atual = etapaDoRascunho(d);
  if (d.ordemEtapas === 5) {
    const m = typeof d.etapaMax === "number" && Number.isFinite(d.etapaMax) ? Math.round(d.etapaMax) : -1;
    return Math.max(atual, m >= 0 ? posMaxDaV5(Math.min(9, m)) : 0);
  }
  if (d.ordemEtapas === 4) {
    const m = typeof d.etapaMax === "number" && Number.isFinite(d.etapaMax) ? Math.round(d.etapaMax) : -1;
    return Math.max(atual, m in DE_6_PARA_10 ? DE_6_PARA_10[m] : 0);
  }
  if (d.ordemEtapas !== VERSAO_ORDEM_ETAPAS) return atual;
  const max = typeof d.etapaMax === "number" && Number.isFinite(d.etapaMax) ? Math.min(ULTIMA_ETAPA, Math.max(0, Math.round(d.etapaMax))) : 0;
  return Math.max(atual, max);
}

/**
 * Etapa (ID) pedida em `?etapa=` (link do checklist da Visão geral); inválida = null. Aceita o número ou o NOME do
 * passo (`?etapa=fotos`), que não muda quando a ordem dos passos muda; os nomes dos 6 passos (onde, espaco, revisar)
 * continuam valendo.
 */
export function etapaDaUrl(v: string | null | undefined): number | null {
  if (typeof v !== "string") return null;
  if (/^[0-9]$/.test(v)) return Number(v);
  return Object.hasOwn(ETAPA, v) ? ETAPA[v as keyof typeof ETAPA] : null;
}
