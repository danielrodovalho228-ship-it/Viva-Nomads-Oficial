/*
  E1498 — OS NÚMEROS DE CONFIANÇA (melhoria do Perfil da consulta do Airbnb, item 1; textos fechados do coordenador,
  15/12). PURO: a fonte única dos números e dos textos, usada no espelho "Como os outros veem você", na linha de resumo
  da candidatura (o que o proprietário vê) e no cartão do proprietário na página do anúncio.
   • Estadias e meses vêm SÓ dos contratos no estado final da E1419 ("concluido"); os outros estados não contam.
   • Meses = dias das estadias concluídas ÷ 30, arredondado para baixo.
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
  /** Soma do prazo (dias) desses contratos. */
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

/** As linhas de contratos → os números. Só o estado "concluido" entra (o filtro também vai na consulta). */
export function somarEstadias(linhas: readonly { status: string | null; prazo_total_dias: number | string | null }[]): NumerosDeConfianca {
  let estadias = 0;
  let dias = 0;
  for (const l of linhas) {
    if (l.status !== STATUS_ESTADIA_CONCLUIDA) continue;
    estadias += 1;
    const d = Number(l.prazo_total_dias);
    if (Number.isFinite(d) && d > 0) dias += d;
  }
  return { estadias, dias };
}

export const textoEstadias = (n: number): string => (n === 1 ? "1 estadia concluída" : `${n} estadias concluídas`);

export function textoMeses(m: number, papel: PapelDosNumeros): string {
  if (papel === "morador") return m === 1 ? "1 mês morado pela Viva" : `${m} meses morados pela Viva`;
  return m === 1 ? "1 mês alugado pela Viva" : `${m} meses alugados pela Viva`;
}

/** O toque nas estadias (e nos meses, quando aparecem): "{d} dias em {e} estadias". */
export const textoDiasEmEstadias = (dias: number, estadias: number): string => `${dias} dias em ${estadias} ${estadias === 1 ? "estadia" : "estadias"}`;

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
