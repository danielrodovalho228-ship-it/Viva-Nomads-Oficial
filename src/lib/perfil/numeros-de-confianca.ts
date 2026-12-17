/*
  E1498 — OS NÚMEROS DE CONFIANÇA (melhoria do Perfil da consulta do Airbnb, item 1; textos fechados do coordenador,
  15/12). PURO: a fonte única dos números e dos textos, usada no espelho "Como os outros veem você", na linha de resumo
  da candidatura (o que o proprietário vê) e no cartão do proprietário na página do anúncio.
   • Estadias e meses vêm SÓ dos contratos no estado final da E1419 ("concluido"); os outros estados não contam.
   • Meses = dias das estadias concluídas ÷ 30, arredondado para baixo. Os dias são os efetivamente morados (decisão do
     coordenador, 16/12): o período do contrato cortado na entrega das chaves (diasMorados).
   • EX-4 (decisão do coordenador, 15/12, 18:14): a peça dos meses só aparece com 1 ou mais; com 0 (estadias
     concluídas que somam menos de 30 dias), não aparece em sítio nenhum. As estadias aparecem a partir de 1, e o toque
     nelas dá sempre "{d} dias em {e} estadias". A linha de resumo junta só as peças que existem, com " · ".
   • Avaliações: a contagem e a nota das avaliações publicadas (a mesma reputação dos cartões).
   • Imóveis ativos: o número da vitrine pública (contarImoveisPublicosDoDono), só no proprietário.
   • Cerca: sem estadia concluída, NENHUM número (nem zero) — ficam o "Na Viva desde" e os selos verdadeiros. Sem
     rankings, comparações ou contagens de visualizações.
*/
import { desdeLabel } from "./perfil-publico.ts";

export const STATUS_ESTADIA_CONCLUIDA = "concluido";
export const DIAS_POR_MES = 30;

export type PapelDosNumeros = "morador" | "proprietario";

export interface NumerosDeConfianca {
  /** Contratos concluídos. */
  estadias: number;
  /** Soma dos dias efetivamente morados nesses contratos (diasMorados). */
  dias: number;
}

export interface Reputacao {
  media: number;
  n: number;
}

export const ARRANQUE_A_FRIO = "Ainda não há estadias concluídas na Viva. Quando você concluir a primeira, seus números aparecem aqui.";

export function mesesDeEstadia(dias: number): number {
  return Number.isFinite(dias) && dias > 0 ? Math.floor(dias / DIAS_POR_MES) : 0;
}

/** Uma linha de contrato para os números: o estado, o prazo, o período (contratos.periodo) e a data das chaves da saída. */
export interface LinhaEstadia {
  status: string | null;
  prazo_total_dias: number | string | null;
  periodo?: string | null;
  chaves_entregues_em?: string | null;
}

const DIA_MS = 86_400_000;

/** "AAAA-MM-DD" → dias desde 1970 (UTC), ou null. */
function diaDoCalendario(s: string | null | undefined): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(s ?? ""));
  if (!m) return null;
  const t = Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  const d = new Date(t);
  if (d.getUTCFullYear() !== Number(m[1]) || d.getUTCMonth() !== Number(m[2]) - 1 || d.getUTCDate() !== Number(m[3])) return null;
  return Math.round(t / DIA_MS);
}

/**
 * O período do contrato (contratos.periodo, daterange) como [início, fim exclusivo] em dias. O PostgREST devolve a forma
 * canónica "[2026-01-01,2026-04-01)"; a fechada "[2026-01-01,2026-03-31]" também vale. Ilegível ou vazio → null.
 */
export function periodoEmDias(periodo: string | null | undefined): { inicio: number; fimExclusivo: number } | null {
  const m = /^([[(])\s*([0-9-]+)\s*,\s*([0-9-]+)\s*([\])])$/.exec(String(periodo ?? "").trim());
  if (!m) return null;
  const a = diaDoCalendario(m[2]);
  const b = diaDoCalendario(m[3]);
  if (a === null || b === null) return null;
  const inicio = m[1] === "[" ? a : a + 1;
  const fimExclusivo = m[4] === "]" ? b + 1 : b;
  return fimExclusivo > inicio ? { inicio, fimExclusivo } : null;
}

/**
 * Decisão do coordenador (16/12): os dias EFETIVAMENTE morados de uma estadia concluída.
 *  • O período do contrato (contratos.periodo, do 1.º início ao último fim dos blocos), cortado na data de saída efetiva;
 *    o dia da saída conta (um contrato de 90 dias encerrado ao dia 40 conta 40).
 *  • A data de saída efetiva que existe é a da entrega das chaves (conferencias.chaves_entregues_em, da vistoria de
 *    saída, E1419). LIMITE CONHECIDO: o pedido de encerramento concluído (contrato_encerramento_pedidos) não grava data
 *    de saída (só criado_em, atualizado_em e resolvido_em, que é a hora em que a Central o resolveu); por isso não entra.
 *  • Sem saída antecipada registada (sem chaves, ou chaves no último dia ou depois), vale o período inteiro; chaves antes
 *    do início (dado incoerente) também não cortam.
 *  • Sem período (contrato sem blocos): o prazo do contrato (a regra A); sem início não há como cortar.
 */
export function diasMorados(l: LinhaEstadia): number {
  const p = periodoEmDias(l.periodo);
  if (!p) {
    const d = Number(l.prazo_total_dias);
    return Number.isFinite(d) && d > 0 ? d : 0;
  }
  const chaves = diaDoCalendario(l.chaves_entregues_em);
  const fim = chaves !== null && chaves >= p.inicio && chaves + 1 < p.fimExclusivo ? chaves + 1 : p.fimExclusivo;
  return fim - p.inicio;
}

/** As linhas de contratos → os números. Só o estado "concluido" entra (o filtro também vai na consulta). */
export function somarEstadias(linhas: readonly LinhaEstadia[]): NumerosDeConfianca {
  let estadias = 0;
  let dias = 0;
  for (const l of linhas) {
    if (l.status !== STATUS_ESTADIA_CONCLUIDA) continue;
    estadias += 1;
    dias += diasMorados(l);
  }
  return { estadias, dias };
}

export const textoEstadias = (n: number): string => (n === 1 ? "1 estadia concluída" : `${n} estadias concluídas`);

export function textoMeses(m: number, papel: PapelDosNumeros): string {
  if (papel === "morador") return m === 1 ? "1 mês morado pela Viva" : `${m} meses morados pela Viva`;
  return m === 1 ? "1 mês alugado pela Viva" : `${m} meses alugados pela Viva`;
}

/**
 * O toque nas estadias (e nos meses, quando aparecem), com o singular (decisão do coordenador, 16/12): "1 dia em 1
 * estadia", "{d} dias em 1 estadia", "1 dia em {e} estadias", "{d} dias em {e} estadias".
 */
export const textoDiasEmEstadias = (dias: number, estadias: number): string =>
  `${dias} ${dias === 1 ? "dia" : "dias"} em ${estadias} ${estadias === 1 ? "estadia" : "estadias"}`;

/** "4,9 (5 avaliações)" / "4,9 (1 avaliação)". */
export function textoNota(r: Reputacao): string {
  const media = r.media.toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  return `${media} (${r.n} ${r.n === 1 ? "avaliação" : "avaliações"})`;
}

export const textoImoveisAtivos = (n: number): string => (n === 1 ? "1 imóvel ativo" : `${n} imóveis ativos`);

/** EX-4: a peça dos meses, só com 1 mês ou mais (com 0, null: não aparece em sítio nenhum). */
export function pecaDosMeses(n: NumerosDeConfianca, papel: PapelDosNumeros): string | null {
  const m = mesesDeEstadia(n.dias);
  return m >= 1 ? textoMeses(m, papel) : null;
}

/** EX-4: junta só as peças que existem, com " · " (nunca separador solto, na ponta ou com lugar vazio). */
export function juntarPecas(pecas: readonly (string | null | undefined | false)[]): string {
  return pecas
    .filter((x): x is string => typeof x === "string")
    .map((x) => x.trim())
    .filter((x) => x.length > 0)
    .join(" · ");
}

const temEstadias = (n: NumerosDeConfianca | null | undefined): n is NumerosDeConfianca => !!n && n.estadias > 0;
const temNota = (r: Reputacao | null | undefined): r is Reputacao => !!r && r.n > 0;

/** Candidatura (o morador visto pelo proprietário): "3 estadias concluídas · 7 meses morados pela Viva · 4,9 (5 avaliações)". */
export function linhaResumoCandidatura(p: { numeros: NumerosDeConfianca | null | undefined; reputacao: Reputacao | null | undefined }): string | null {
  if (!temEstadias(p.numeros)) return null;
  return juntarPecas([textoEstadias(p.numeros.estadias), pecaDosMeses(p.numeros, "morador"), temNota(p.reputacao) && textoNota(p.reputacao)]);
}

/** Anúncio (o proprietário): "6 estadias concluídas · 4,8 (6 avaliações) · Na Viva desde março de 2025". */
export function linhaResumoAnuncio(p: { numeros: NumerosDeConfianca | null | undefined; reputacao: Reputacao | null | undefined; desde: string | null | undefined }): string | null {
  if (!temEstadias(p.numeros)) return null;
  return juntarPecas([textoEstadias(p.numeros.estadias), temNota(p.reputacao) && textoNota(p.reputacao), desdeLabel(p.desde)]);
}

export interface NumeroVisivel {
  chave: "estadias" | "meses" | "avaliacoes" | "imoveis";
  texto: string;
  /** O que abre ao toque (nas estadias, sempre; nos meses, quando aparecem). */
  detalhe?: string;
}

/** O espelho do Perfil: os números do papel, ou nenhum (a tela mostra o ARRANQUE_A_FRIO a quem é dono do perfil). */
export function numerosVisiveis(p: {
  numeros: NumerosDeConfianca | null | undefined;
  papel: PapelDosNumeros;
  reputacao: Reputacao | null | undefined;
  imoveisAtivos?: number | null;
}): NumeroVisivel[] {
  if (!temEstadias(p.numeros)) return [];
  const detalhe = textoDiasEmEstadias(p.numeros.dias, p.numeros.estadias);
  const out: NumeroVisivel[] = [{ chave: "estadias", texto: textoEstadias(p.numeros.estadias), detalhe }];
  const meses = pecaDosMeses(p.numeros, p.papel);
  if (meses) out.push({ chave: "meses", texto: meses, detalhe });
  if (temNota(p.reputacao)) out.push({ chave: "avaliacoes", texto: textoNota(p.reputacao) });
  if (p.papel === "proprietario" && typeof p.imoveisAtivos === "number" && p.imoveisAtivos > 0) out.push({ chave: "imoveis", texto: textoImoveisAtivos(p.imoveisAtivos) });
  return out;
}

/**
 * O cartão "Seu perfil público" (DP-1, opção A — decisão do coordenador, 16/12): UMA lista, a do papel do modo ativo.
 * Com estadias concluídas, os números visíveis (com a nota, se houver); sem estadias e com avaliações, só a linha das
 * avaliações; sem nada, o arranque a frio (a frase fechada é o estado vazio de todos os números — nunca "Ainda sem
 * avaliações" ao lado). Leitura dos números que falhou (null) e sem nota: nada.
 */
export function numerosDoCartao(p: Parameters<typeof numerosVisiveis>[0]): { numeros: NumeroVisivel[]; arranque: boolean } {
  const numeros = numerosVisiveis(p);
  if (numeros.length > 0) return { numeros, arranque: false };
  if (temNota(p.reputacao)) return { numeros: [{ chave: "avaliacoes", texto: textoNota(p.reputacao) }], arranque: false };
  return { numeros: [], arranque: !!p.numeros };
}
