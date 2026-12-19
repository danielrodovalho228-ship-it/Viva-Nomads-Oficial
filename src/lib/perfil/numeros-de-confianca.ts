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
   • O avaliador (decisão do coordenador, 16/12): os trabalhos ("{n} imóveis avaliados", os imóveis dos pedidos de
     avaliação concluídos com o laudo emitido), a nota ("4,8 (5 notas de proprietários)": "notas", e não "avaliações",
     para não chocar com "imóveis avaliados" na mesma linha) e o tempo ("Na Viva desde {mês/ano}", a data da conta).
   • A regra para todos os papéis (decisão do coordenador, 16/12): sem nada para contar, numerosDoPapel devolve a frase do
     arranque a frio desse papel, nunca uma lista vazia. A leitura que falhou não é "nada para contar" (seria afirmar o
     que não se sabe): é o estado "sem-leitura", e a tela não mostra nada.
*/
import { desdeLabel } from "./perfil-publico.ts";
import { MINIMO_AVALIACOES_PARA_MEDIA } from "../anuncio/pagina-nova.ts";

export const STATUS_ESTADIA_CONCLUIDA = "concluido";
export const DIAS_POR_MES = 30;

export type PapelDosNumeros = "morador" | "proprietario";
/** Os três papéis da fonte única: os dois das estadias e o avaliador. */
export type PapelDaFonte = PapelDosNumeros | "avaliador";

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
export const ARRANQUE_A_FRIO_AVALIADOR = "Ainda não há imóveis avaliados na Viva. Quando você concluir a primeira avaliação, seus números aparecem aqui.";

/** A frase do arranque a frio de cada papel (o estado de "nada para contar"). */
export const ARRANQUE_A_FRIO_DO_PAPEL: Readonly<Record<PapelDaFonte, string>> = {
  morador: ARRANQUE_A_FRIO,
  proprietario: ARRANQUE_A_FRIO,
  avaliador: ARRANQUE_A_FRIO_AVALIADOR,
};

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

const mediaComVirgula = (media: number): string => media.toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 });

/** "4,9 (5 avaliações)" / "4,9 (1 avaliação)". */
export function textoNota(r: Reputacao): string {
  return `${mediaComVirgula(r.media)} (${r.n} ${r.n === 1 ? "avaliação" : "avaliações"})`;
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
  chave: "estadias" | "meses" | "avaliacoes" | "imoveis" | "avaliados" | "notas" | "desde";
  texto: string;
  /** O que abre ao toque (nas estadias, sempre; nos meses, quando aparecem). */
  detalhe?: string;
}

/**
 * As peças das estadias (morador e proprietário), ou nenhuma. PEÇA INTERNA da fonte: as superfícies leem numerosDoPapel,
 * que nunca devolve a lista vazia (a regra dos três papéis, decisão do coordenador de 16/12).
 */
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


// ── O avaliador (decisão do coordenador, 16/12) ─────────────────────────────────────────────────────────────────────

/** O estado do pedido de avaliação concluído, com o laudo (o registo) emitido (vistoria_pedidos, 0215). */
export const STATUS_AVALIACAO_CONCLUIDA = "laudo_emitido";

export interface NumerosDoAvaliador {
  /** Os imóveis (distintos) dos pedidos de avaliação concluídos, com o laudo emitido. */
  imoveisAvaliados: number;
  /** A nota que os proprietários deram ao avaliador (só as publicadas), ou null. */
  notas: Reputacao | null;
  /** A data da conta ("Na Viva desde"). */
  desde: string | null;
}

/** Os pedidos de avaliação → os imóveis avaliados: só os concluídos com o laudo emitido; o mesmo imóvel conta uma vez. */
export function contarImoveisAvaliados(pedidos: readonly { status: string | null; property_id: string | null }[]): number {
  return new Set(pedidos.filter((p) => p.status === STATUS_AVALIACAO_CONCLUIDA && p.property_id).map((p) => p.property_id)).size;
}

export const textoImoveisAvaliados = (n: number): string => (n === 1 ? "1 imóvel avaliado" : `${n} imóveis avaliados`);

/** "4,8 (5 notas de proprietários)" / "4,8 (1 nota de proprietário)". */
export function textoNotasDeProprietarios(r: Reputacao): string {
  return `${mediaComVirgula(r.media)} (${r.n} ${r.n === 1 ? "nota de proprietário" : "notas de proprietários"})`;
}

/**
 * DA-2 (Gerente, 19/12): a média do avaliador só a partir de MINIMO_AVALIACOES_PARA_MEDIA notas de proprietários, a mesma
 * regra da nota do imóvel; abaixo, só a contagem ("2 notas de proprietários").
 */
export function pecaDasNotasDoAvaliador(r: Reputacao): string {
  return r.n >= MINIMO_AVALIACOES_PARA_MEDIA ? textoNotasDeProprietarios(r) : `${r.n} ${r.n === 1 ? "nota de proprietário" : "notas de proprietários"}`;
}

const temTrabalhos = (a: NumerosDoAvaliador | null | undefined): a is NumerosDoAvaliador => !!a && a.imoveisAvaliados > 0;

/**
 * As peças do avaliador: os trabalhos, a nota (se houver) e, com `comDesde`, o tempo. Sem trabalhos, nenhuma (nem zero).
 * DA-1 (Pista 4, cura (a)): o cartão "Seu perfil público" não leva o tempo (o cabeçalho do cartão já diz "Na Viva
 * desde"); a linha pública (linhaResumoAvaliador), sem esse cabeçalho, leva-o.
 */
function pecasDoAvaliador(a: NumerosDoAvaliador | null | undefined, comDesde: boolean): NumeroVisivel[] {
  if (!temTrabalhos(a)) return [];
  const out: NumeroVisivel[] = [{ chave: "avaliados", texto: textoImoveisAvaliados(a.imoveisAvaliados) }];
  if (temNota(a.notas)) out.push({ chave: "notas", texto: pecaDasNotasDoAvaliador(a.notas) });
  const desde = comDesde ? desdeLabel(a.desde) : null;
  if (desde) out.push({ chave: "desde", texto: desde });
  return out;
}

/** Perfil público do avaliador: "12 imóveis avaliados · 4,8 (5 notas de proprietários) · Na Viva desde março de 2025". */
export function linhaResumoAvaliador(a: NumerosDoAvaliador | null | undefined): string | null {
  const pecas = pecasDoAvaliador(a, true);
  return pecas.length ? juntarPecas(pecas.map((x) => x.texto)) : null;
}

// ── A regra dos três papéis (decisão do coordenador, 16/12) ─────────────────────────────────────────────────────────

/** O que se sabe de um papel. numeros/avaliador null = a leitura falhou. */
export type EntradaDosNumeros =
  | { papel: PapelDosNumeros; numeros: NumerosDeConfianca | null | undefined; reputacao: Reputacao | null | undefined; imoveisAtivos?: number | null }
  | { papel: "avaliador"; avaliador: NumerosDoAvaliador | null | undefined };

/**
 * Os números de um papel. Nunca uma lista vazia: há números (pelo menos um), ou a frase do arranque a frio do papel
 * (nada para contar), ou "sem-leitura" (a leitura falhou: não se afirma que não há nada).
 */
export type NumerosDoPapel =
  | { estado: "numeros"; numeros: [NumeroVisivel, ...NumeroVisivel[]] }
  | { estado: "arranque"; frase: string }
  | { estado: "sem-leitura" };

/**
 * A fonte única dos números de qualquer papel (o cartão "Seu perfil público" e o que vier). Morador e proprietário: com
 * estadias concluídas, as peças das estadias (com a nota, se houver); sem estadias e com avaliações, só a nota (DP-1,
 * opção A). Avaliador: com imóveis avaliados, as peças dele. Sem nada disso, o arranque a frio do papel.
 */
export function numerosDoPapel(e: EntradaDosNumeros): NumerosDoPapel {
  let pecas: NumeroVisivel[];
  let leu: boolean;
  if (e.papel === "avaliador") {
    pecas = pecasDoAvaliador(e.avaliador, false);
    leu = !!e.avaliador;
  } else {
    pecas = numerosVisiveis(e);
    if (pecas.length === 0 && temNota(e.reputacao)) pecas = [{ chave: "avaliacoes", texto: textoNota(e.reputacao) }];
    leu = !!e.numeros;
  }
  const [primeiro, ...resto] = pecas;
  if (primeiro) return { estado: "numeros", numeros: [primeiro, ...resto] };
  return leu ? { estado: "arranque", frase: ARRANQUE_A_FRIO_DO_PAPEL[e.papel] } : { estado: "sem-leitura" };
}
