/*
  Preço "tudo incluído" — FONTE ÚNICA da verdade (corrige a divergência do E2E:
  o card somava aluguel + consumo e a página do imóvel somava aluguel + condomínio
  + consumo, exibindo valores diferentes para o mesmo imóvel).

  Regra: "tudo incluído" = ALUGUEL + CONDOMÍNIO + CONSUMO FIXO estimado.
  - condomínio: entra sempre que houver (custo mensal recorrente do imóvel).
  - consumo: só quando o regime é "fixo" (valor estimado no contrato); no regime
    "medido" o consumo é variável e não entra no número exibido.

  Pura e client-safe: usada pelo card da busca, pela página do imóvel e por
  qualquer outra superfície — todas convergem para o mesmo valor.
*/

import type { Property } from "@/lib/types";
import { formatBRL } from "./utils.ts";
import type { LimpezaEstadia } from "./anuncio/limpeza-estadia.ts";
import { comissaoSobreContrato } from "./cobranca/regra.ts";
import { DIAS_DO_MES, mesesDeReferencia, totalDaEstadia } from "./estadia-em-dias.ts";

export interface TudoIncluido {
  aluguel: number;
  condominio: number;
  consumoFixo: number; // 0 quando o regime é "medido"
  limpezaMes: number; // pacote de limpeza durante a estadia (0 = sem pacote ou já incluído no mensal)
  total: number; // aluguel + condominio + consumoFixo + limpezaMes
  temExtras: boolean; // total > aluguel (há condomínio e/ou consumo fixo)
}

/** Campos que entram no total do mês (o resto do imóvel não importa para a conta). */
export type CamposTotalMes = Pick<Property, "monthlyPrice" | "condoFee" | "utilitiesMode" | "utilitiesEstimate" | "limpezaEstadia">;

/** I3 (delta da Charlie, coordenador 05/12): a frase do benefício real do morador — uma vez só, na caixa de preço do
 *  anúncio, logo abaixo do "Total por mês"; nunca nos cartões. */
export const TEXTO_SEM_TAXA_PLATAFORMA = "Sem taxa de plataforma para você.";

/** Calcula o "tudo incluído" mensal de um imóvel (fonte única). */
export function calcularTudoIncluido(property: CamposTotalMes): TudoIncluido {
  const aluguel = property.monthlyPrice ?? 0;
  const condominio = property.condoFee ?? 0;
  const consumoFixo =
    property.utilitiesMode === "fixed" ? property.utilitiesEstimate ?? 0 : 0;
  const limpezaMes = property.limpezaEstadia && property.limpezaEstadia.valorMes > 0 ? property.limpezaEstadia.valorMes : 0;
  const total = aluguel + condominio + consumoFixo + limpezaMes;
  return { aluguel, condominio, consumoFixo, limpezaMes, total, temExtras: total > aluguel };
}

/** "valor mensal R$ 3.600 + condomínio R$ 350 + contas R$ 150" — a conta aberta do mês (só as parcelas que existem). */
export function parcelasDoMes(m: TudoIncluido): string {
  const partes = [`valor mensal ${formatBRL(m.aluguel)}`];
  if (m.condominio > 0) partes.push(`condomínio ${formatBRL(m.condominio)}`);
  if (m.consumoFixo > 0) partes.push(`contas ${formatBRL(m.consumoFixo)}`);
  if (m.limpezaMes > 0) partes.push(`limpeza ${formatBRL(m.limpezaMes)}`);
  return partes.join(" + ");
}

/*
  E139 — a conta do PERÍODO, uma só para o Passo 8 inteiro (prévia, simulador e comparador): o total do mês é o de
  calcularTudoIncluido; o morador paga esse total × meses, direto ao dono; a taxa de serviço é a da regra
  (comissaoSobreContrato: valor mensal × meses × taxa — condomínio e contas não entram na base).
*/
export interface ContaPeriodo {
  mes: TudoIncluido;
  meses: number;
  /** total do mês × meses: o que o morador paga ao dono no período. */
  totalMorador: number;
  /** valor mensal × meses: a base da taxa. */
  baseTaxa: number;
  taxa: number;
  valorTaxa: number;
}

export function contaDoPeriodo(campos: CamposTotalMes, meses: number, taxa: number): ContaPeriodo | null {
  const mes = calcularTudoIncluido(campos);
  const m = Number.isFinite(meses) ? Math.floor(meses) : 0;
  if (!(mes.aluguel > 0) || m < 1) return null;
  const centavos = (v: number) => Math.round(v * 100) / 100;
  return {
    mes,
    meses: m,
    totalMorador: centavos(mes.total * m),
    baseTaxa: centavos(mes.aluguel * m),
    taxa,
    valorTaxa: comissaoSobreContrato(mes.aluguel, m, taxa),
  };
}

/** Total "tudo incluído" × meses (para o total do período na busca). */
export function totalPeriodo(property: Property, meses: number): number {
  return calcularTudoIncluido(property).total * Math.max(0, Math.floor(meses));
}

/*
  CUSTO TOTAL DO MÊS (ordem 1a555bfa) — a mesma conta na página do imóvel, no cartão
  da busca/home e na barra fixa do celular. O total é o mesmo de calcularTudoIncluido.
  Pagamentos únicos (preparação, limpeza de saída) ficam FORA do total; IPTU não
  existe no cadastro, então o texto avisa que não está incluso.
*/
export interface LinhaTotalMensal {
  chave: "mensal" | "condominio" | "contas" | "limpeza" | "viva";
  rotulo: string;
  valor: number;
  /** Pacote de limpeza sem custo extra: a linha diz "incluída no valor mensal" e soma 0. */
  incluida?: boolean;
  /** Contas fixas são estimativa combinada no contrato. */
  estimativa?: boolean;
}

export interface PagamentoUnico {
  chave: "preparacao" | "saida";
  rotulo: string;
  valor: number;
}

export interface TotalMensal {
  total: number;
  linhas: LinhaTotalMensal[];
  unicos: PagamentoUnico[];
  /** Regime "real": o consumo é medido e não entra no total. */
  contasMedidas: boolean;
  /** E923: contas fixas SEM estimativa — o anúncio não informa o valor e nada de água, luz e gás entra no total. */
  contasNaoInformadas: boolean;
  iptuNaoIncluso: true;
}

const positivo = (n: unknown): n is number => typeof n === "number" && Number.isFinite(n) && n > 0;

export function calcularTotalMensal(property: Property): TotalMensal {
  const inc = calcularTudoIncluido(property);
  const linhas: LinhaTotalMensal[] = [{ chave: "mensal", rotulo: "Valor mensal", valor: inc.aluguel }];
  if (positivo(inc.condominio)) linhas.push({ chave: "condominio", rotulo: "Condomínio", valor: inc.condominio });
  if (positivo(inc.consumoFixo)) {
    linhas.push({ chave: "contas", rotulo: "Água, luz e gás (estimativa)", valor: inc.consumoFixo, estimativa: true });
  }
  const pacote: LimpezaEstadia | null | undefined = property.limpezaEstadia;
  if (pacote) {
    const qtd = pacote.porMes === 1 ? "1 por mês" : `${pacote.porMes} por mês`;
    if (inc.limpezaMes > 0) linhas.push({ chave: "limpeza", rotulo: `Limpeza durante a estadia (${qtd})`, valor: inc.limpezaMes });
    else linhas.push({ chave: "limpeza", rotulo: `Limpeza durante a estadia (${qtd}): incluída no valor mensal`, valor: 0, incluida: true });
  }
  linhas.push({ chave: "viva", rotulo: "Taxa da Viva para você", valor: 0 });
  const unicos: PagamentoUnico[] = [];
  if (positivo(property.prepFee)) unicos.push({ chave: "preparacao", rotulo: "Limpeza de preparação", valor: property.prepFee });
  if (property.checkoutCleaningEnabled && positivo(property.checkoutCleaningFee)) {
    unicos.push({ chave: "saida", rotulo: "Limpeza de saída", valor: property.checkoutCleaningFee });
  }
  return {
    total: inc.total,
    linhas,
    unicos,
    contasMedidas: situacaoDasContas(property) === "medidas",
    contasNaoInformadas: situacaoDasContas(property) === "nao_informadas",
    iptuNaoIncluso: true,
  };
}

/** Total do mês de uma linha do banco (snake_case) — para respostas, alertas e e-mails que leem a tabela direto. */
export function totalMesDaLinha(r: { monthly_price?: number | null; condo_fee?: number | null; utilities_mode?: string | null; utilities_estimate?: number | null }): number {
  return calcularTudoIncluido({
    monthlyPrice: Number(r.monthly_price ?? 0),
    condoFee: r.condo_fee == null ? undefined : Number(r.condo_fee),
    utilitiesMode: r.utilities_mode === "fixed" ? "fixed" : undefined,
    utilitiesEstimate: r.utilities_estimate == null ? undefined : Number(r.utilities_estimate),
    limpezaEstadia: undefined,
  } as CamposTotalMes).total;
}

/**
 * Total do mês no FECHAMENTO (Prompt 47, adendo): a mesma conta do cartão, com o valor mensal acordado na proposta
 * quando houver. O total do período do fechamento = rotuloPreco({ mensal: isto, meses }).total — igual ao do cartão.
 */
export function mensalDoFechamento(property: CamposTotalMes, valorMensalAcordado?: number | null): number {
  const mensal = valorMensalAcordado && valorMensalAcordado > 0 ? valorMensalAcordado : property.monthlyPrice;
  return calcularTudoIncluido({ ...property, monthlyPrice: mensal }).total;
}

/** Anota o total do mês (mesma conta do cartão) para filtro, ordem e pino da busca. */
export function comTotalMes<T extends Property>(property: T): T & { totalMes: number } {
  return { ...property, totalMes: calcularTotalMensal(property).total };
}

/** Textos do cartão: total em destaque e o detalhe menor embaixo. */
export function textosTotalMensal(property: Property): { destaque: string; detalhe: string } {
  const t = calcularTotalMensal(property);
  const extras: string[] = [];
  if (t.linhas.some((l) => l.chave === "condominio")) extras.push("condomínio");
  if (t.linhas.some((l) => l.chave === "contas")) extras.push("contas");
  if (t.linhas.some((l) => l.chave === "limpeza" && !l.incluida)) extras.push("limpeza");
  let detalhe = `Valor mensal ${formatBRL(t.linhas[0].valor)}`;
  if (extras.length > 0) detalhe += ` + ${extras.join(" e ")}`;
  else if (t.contasMedidas) detalhe += " + consumo medido";
  return { destaque: `${formatBRL(t.total)}/mês total`, detalhe };
}

/*
  PROP-2 — PREÇO NUMA FONTE SÓ, SEMPRE COM RÓTULO. Toda tela que mostra valor de imóvel, proposta ou contrato passa
  por precoRotulado: "Mensal" (o aluguel), "Total por mês (com contas)" e "Total do contrato" — este sempre com a conta
  aberta ("4 × R$ 3.400 + limpeza de preparação R$ 450 = R$ 14.050"). Nada de número solto sem nome.
*/
export const ROTULO_MENSAL = "Mensal";
export const ROTULO_TOTAL_MES = "Total por mês (com contas)";
export const ROTULO_TOTAL_CONTRATO = "Total do contrato";
/**
  E923 — a situação de água, luz e gás no total do mês, numa função só (o cartão, a composição do mês e a nota do total da
  página leem daqui):
    • "no_total"       — contas fixas COM estimativa (> 0): o valor entra no total do mês;
    • "medidas"        — consumo real: medido e cobrado à parte, fora do total;
    • "nao_informadas" — contas fixas SEM estimativa (vazia, nula ou zero): o dono escolheu "valor fixo estimado" e não informou o
                         valor, então o total não tem nada de água, luz e gás e o anúncio não diz quanto custam.
*/
export type SituacaoDasContas = "no_total" | "medidas" | "nao_informadas";
/** Só o modo e a estimativa importam; a estimativa ausente conta como vazia. */
export type CamposDasContas = Pick<CamposTotalMes, "utilitiesMode"> & { utilitiesEstimate?: number | null };
export function situacaoDasContas(p: CamposDasContas): SituacaoDasContas {
  if (p.utilitiesMode !== "fixed") return "medidas";
  return positivo(p.utilitiesEstimate) ? "no_total" : "nao_informadas";
}

/**
  E899 (Daniel, 13/11): o aviso curto que fecha a linha do total no cartão de imóvel ("R$ Y em N meses · aviso").
  Os textos existem SÓ aqui, um por situação das contas. Regra absoluta do coordenador (E923): "tudo incluído" nunca aparece
  quando não está tudo incluído — só vale com as contas DENTRO do total do mês. Nunca dois textos, nunca nenhum.
*/
export const AVISO_TUDO_INCLUIDO = "tudo incluído";
export const AVISO_CONTAS_A_PARTE = "água, luz e gás à parte";
export const AVISO_CONTAS_NAO_INFORMADAS = "água, luz e gás não informados";
const AVISO_POR_SITUACAO: Record<SituacaoDasContas, string> = {
  no_total: AVISO_TUDO_INCLUIDO,
  medidas: AVISO_CONTAS_A_PARTE,
  nao_informadas: AVISO_CONTAS_NAO_INFORMADAS,
};
export function avisoCurtoDoTotal(p: CamposDasContas): string {
  return AVISO_POR_SITUACAO[situacaoDasContas(p)];
}
/**
  E251 (d): o anúncio ainda não tem contrato. Na prévia do Passo 10 e no cartão de Meus anúncios, o total do período
  se chama "Estadia mínima (N meses)", com a mesma conta; "Total do contrato" fica só onde há contrato de verdade.
*/
export function rotuloEstadiaMinima(meses: number): string {
  const n = Math.max(1, Math.round(meses));
  return `Estadia mínima (${n} ${n === 1 ? "mês" : "meses"})`;
}
/** Pagamento único da entrada (vai no 1º pagamento); a limpeza de saída fica para o fim. */
export const ROTULO_PREPARACAO = "Limpeza de preparação";

export interface ParcelaPreco {
  rotulo: string;
  valor: number;
}

export interface EntradaPreco {
  /** Aluguel do mês (já com desconto, se houver). */
  mensal: number;
  /** O que entra todo mês além do aluguel (condomínio, contas, limpezas, taxa pet), na ordem de exibição. */
  extrasMes?: ParcelaPreco[];
  /** Duração em meses; sem duração não há total do contrato. */
  meses?: number | null;
  /** Pagamentos únicos que entram no total do contrato (preparação, saída). */
  unicos?: ParcelaPreco[];
}

export interface PrecoRotulado {
  mensal: number;
  totalPorMes: number;
  totalContrato: number | null;
  meses: number | null;
  /** Parcelas do mês (a 1ª é sempre o "Mensal"); somam totalPorMes. */
  parcelasMes: ParcelaPreco[];
  unicos: ParcelaPreco[];
  /** A conta do total do contrato, por extenso; null sem duração. */
  conta: string | null;
}

const centavos = (n: number) => Math.round(n * 100) / 100;

export function precoRotulado(e: EntradaPreco): PrecoRotulado {
  const mensal = centavos(Number(e.mensal) || 0);
  const extras = (e.extrasMes ?? []).filter((p) => positivo(p.valor)).map((p) => ({ rotulo: p.rotulo, valor: centavos(p.valor) }));
  const unicos = (e.unicos ?? []).filter((p) => positivo(p.valor)).map((p) => ({ rotulo: p.rotulo, valor: centavos(p.valor) }));
  const parcelasMes = [{ rotulo: ROTULO_MENSAL, valor: mensal }, ...extras];
  const totalPorMes = centavos(parcelasMes.reduce((s, p) => s + p.valor, 0));
  const meses = e.meses != null && Number.isFinite(e.meses) && e.meses > 0 ? Math.round(e.meses) : null;
  if (meses == null) return { mensal, totalPorMes, totalContrato: null, meses: null, parcelasMes, unicos, conta: null };
  const totalContrato = centavos(totalPorMes * meses + unicos.reduce((s, p) => s + p.valor, 0));
  const partes = [`${meses} × ${formatBRL(totalPorMes)}`, ...unicos.map((u) => `${u.rotulo.toLowerCase()} ${formatBRL(u.valor)}`)];
  return { mensal, totalPorMes, totalContrato, meses, parcelasMes, unicos, conta: `${partes.join(" + ")} = ${formatBRL(totalContrato)}` };
}

/** Preço de um IMÓVEL (anúncio): as mesmas parcelas de calcularTudoIncluido, com rótulo; os únicos do anúncio. */
export function precoDoImovel(
  p: CamposTotalMes & Partial<Pick<Property, "prepFee" | "checkoutCleaningEnabled" | "checkoutCleaningFee">>,
  meses?: number | null,
): PrecoRotulado {
  const inc = calcularTudoIncluido(p);
  const unicos: ParcelaPreco[] = [];
  if (positivo(p.prepFee)) unicos.push({ rotulo: ROTULO_PREPARACAO, valor: p.prepFee });
  if (p.checkoutCleaningEnabled && positivo(p.checkoutCleaningFee)) unicos.push({ rotulo: "Limpeza de saída", valor: p.checkoutCleaningFee });
  return precoRotulado({
    mensal: inc.aluguel,
    extrasMes: [
      { rotulo: "Condomínio", valor: inc.condominio },
      { rotulo: "Água, luz e gás (estimativa)", valor: inc.consumoFixo },
      { rotulo: "Limpeza durante a estadia", valor: inc.limpezaMes },
    ],
    meses,
    unicos,
  });
}

/** E254-A: o total do período de um ANÚNCIO, com a conta aberta — a mesma função na prévia do Passo 10, no cartão de
 *  Meus anúncios e no cartão da página pública. A limpeza de saída (e a preparação) entram no total do período,
 *  discriminadas na conta, e nunca no "Total por mês". Ex.: "3 × R$ 3.450,00 + limpeza de saída R$ 450,00". */
export interface EstadiaDoImovel {
  meses: number;
  total: number;
  /** A conta por extenso, sem o "= total" (o total vem ao lado). */
  conta: string;
}

export function estadiaDoImovel(p: Parameters<typeof precoDoImovel>[0], meses: number): EstadiaDoImovel | null {
  const r = precoDoImovel(p, meses);
  if (r.totalContrato == null || r.meses == null) return null;
  const conta = [`${r.meses} × ${formatBRL(r.totalPorMes)}`, ...r.unicos.map((u) => `${u.rotulo.toLowerCase()} ${formatBRL(u.valor)}`)].join(" + ");
  return { meses: r.meses, total: r.totalContrato, conta };
}

/*
  E562 (telas): a estadia do ANÚNCIO em DIAS exatos, pela regra única (totalDaEstadia) — a mesma da proposta. A barra
  lateral do anúncio e os passos 1 e 3 do "Pedir para morar" usam esta função com os dias da seleção; a montagem da
  proposta parte dos MESMOS termos (termosDaEstadiaDoImovel), então os dois lados dão o mesmo total.
  Ex.: VN-4A693A, 43 dias: R$ 3.050,00 × 43 dias ÷ 30 (1 mês + 13 dias) + limpeza de preparação R$ 300,00 = R$ 4.671,67.
*/

/** Os termos da estadia que saem do anúncio — os campos de totalDaEstadia (sem os dias). Fonte única do anúncio e da proposta. */
export interface TermosEstadiaDoImovel {
  mensal: number;
  condominio: number;
  consumo: number;
  limpezasMes: number;
  /** Valor de UMA limpeza do pacote (valor do pacote por mês ÷ limpezas por mês). */
  valorLimpeza: number;
  /** Preparação + saída (entram inteiras). */
  limpezaUnica: number;
  unicos: ParcelaPreco[];
}

export function termosDaEstadiaDoImovel(p: Parameters<typeof precoDoImovel>[0]): TermosEstadiaDoImovel {
  const inc = calcularTudoIncluido(p);
  const porMes = p.limpezaEstadia && p.limpezaEstadia.porMes > 0 ? p.limpezaEstadia.porMes : 0;
  const unicos = precoDoImovel(p).unicos;
  return {
    mensal: inc.aluguel,
    condominio: inc.condominio,
    consumo: inc.consumoFixo,
    limpezasMes: porMes,
    valorLimpeza: porMes > 0 && p.limpezaEstadia ? centavos(p.limpezaEstadia.valorMes / porMes) : 0,
    limpezaUnica: centavos(unicos.reduce((s, u) => s + u.valor, 0)),
    unicos,
  };
}

/** "R$ 3.050" (inteiro) / "R$ 4.671,67" (com centavos) — a estadia em dias quase nunca dá real inteiro. */
export function formatBRLExato(v: number): string {
  const inteiro = Math.abs(v - Math.round(v)) < 0.005;
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL", minimumFractionDigits: inteiro ? 0 : 2, maximumFractionDigits: inteiro ? 0 : 2 }).format(v);
}

/** "1 mês + 13 dias", "2 meses", "29 dias" — os dias da estadia em meses de 30 dias e o resto. */
export function periodoPorExtenso(dias: number): string {
  const d = Math.max(0, Math.round(Number(dias) || 0));
  const m = Math.floor(d / DIAS_DO_MES);
  const r = d % DIAS_DO_MES;
  const meses = m > 0 ? `${m} ${m === 1 ? "mês" : "meses"}` : "";
  const resto = r > 0 ? `${r} ${r === 1 ? "dia" : "dias"}` : "";
  return [meses, resto].filter(Boolean).join(" + ") || "0 dias";
}

/** "Total da estadia (43 dias)". */
export function rotuloTotalDaEstadia(dias: number): string {
  const d = Math.max(0, Math.round(Number(dias) || 0));
  return `Total da estadia (${d} ${d === 1 ? "dia" : "dias"})`;
}

export interface EstadiaDoImovelEmDias {
  dias: number;
  total: number;
  /** "1 mês + 13 dias". */
  periodo: string;
  /** "Total da estadia (43 dias)". */
  rotulo: string;
  /** A conta por extenso, sem o "= total". */
  conta: string;
  /** I3 (delta 2): a soma das limpezas únicas (preparação e saída) que entram no total da proposta. */
  unicos: number;
  /** I3 (delta 2): a conta sem as limpezas únicas — a do "Total por N dias" das telas (elas ficam numa linha à parte). */
  contaSemUnicos: string;
}

export function estadiaDoImovelEmDias(p: Parameters<typeof precoDoImovel>[0], dias: number): EstadiaDoImovelEmDias | null {
  const d = Math.round(Number(dias));
  if (!Number.isFinite(d) || d <= 0) return null;
  const t = termosDaEstadiaDoImovel(p);
  const est = totalDaEstadia({ dias: d, mensal: t.mensal, condominio: t.condominio, consumo: t.consumo, limpezasMes: t.limpezasMes, valorLimpeza: t.valorLimpeza, limpezaUnica: t.limpezaUnica });
  const periodo = periodoPorExtenso(d);
  const partes = [`${formatBRLExato(est.recorrenteMes)} × ${d} dias ÷ ${DIAS_DO_MES} (${periodo})`];
  if (est.valorPacote > 0) partes.push(`${est.limpezasPacote} ${est.limpezasPacote === 1 ? "limpeza" : "limpezas"} ${formatBRLExato(est.valorPacote)}`);
  partes.push(...t.unicos.map((u) => `${u.rotulo.toLowerCase()} ${formatBRLExato(u.valor)}`));
  const unicos = Math.round(t.unicos.reduce((soma, u) => soma + u.valor, 0) * 100) / 100;
  return { dias: d, total: est.total, periodo, rotulo: rotuloTotalDaEstadia(d), conta: partes.join(" + "), unicos, contaSemUnicos: partes.slice(0, partes.length - t.unicos.length).join(" + ") };
}

/** "Estadia mínima (3 meses): R$ 10.800,00 · 3 × R$ 3.450,00 + limpeza de saída R$ 450,00" (null com 1 mês). */
export function linhaEstadiaMinima(p: Parameters<typeof precoDoImovel>[0], meses: number): string | null {
  // E756: também com 1 mês (o total de 1 mês tem as limpezas únicas, igual à prévia do Passo 10 e ao cartão da busca).
  if (!(meses >= 1)) return null;
  const e = estadiaDoImovel(p, meses);
  return e ? `${rotuloEstadiaMinima(e.meses)}: ${formatBRL(e.total)} · ${e.conta}` : null;
}

/**
 * QA do Muse (31/10): o cartão de Meus anúncios SEMPRE diz a estadia mínima configurada — com mais de 1 mês, a linha
 * com o total e a conta (E254-A). E756: com 1 mês também (antes só o rótulo, como se o total fosse o do mês — a prévia do
 * Passo 10 somava as limpezas). Sem min_period_days gravado, nada: o cartão não inventa número.
 */
export function estadiaDoCartaoDoDono(p: Parameters<typeof precoDoImovel>[0] & { minPeriodDays?: number | null }, meses: number): string | null {
  if (!p.minPeriodDays || p.minPeriodDays <= 0) return null;
  return linhaEstadiaMinima(p, Math.max(1, meses)) ?? rotuloEstadiaMinima(Math.max(1, meses));
}

/** Termos de uma versão de proposta (os mesmos campos de TermosProposta; os totais batem com calcularTotais). */
export interface TermosPreco {
  valorMensal: number;
  meses: number;
  /** E562: dias exatos da estadia (vazio = meses × 30). */
  dias?: number | null;
  /** E562: ajuste do dono no pacote de limpezas (vazio = round(limpezas por mês × dias ÷ 30)). */
  limpezasPacote?: number | null;
  condominio: number;
  consumo: number;
  limpezasMes: number;
  valorLimpeza: number;
  taxaPet: number;
  limpezaUnica: number;
}

/** Preço de uma PROPOSTA (qualquer versão) ou do contrato que nasceu dela. */
export function precoDaProposta(t: TermosPreco): PrecoRotulado {
  const qtd = Math.round(Number(t.limpezasMes) || 0);
  const dias = Math.round(Number(t.dias));
  // E562: estadia em dias que não fecha meses cheios (ou com pacote de limpezas ajustado) → a regra única em dias.
  if (Number.isFinite(dias) && dias > 0 && (dias % DIAS_DO_MES !== 0 || t.limpezasPacote != null)) return precoDaPropostaEmDias(t, dias);
  return precoRotulado({
    mensal: t.valorMensal,
    extrasMes: [
      { rotulo: "Condomínio", valor: Number(t.condominio) || 0 },
      { rotulo: "Consumo estimado", valor: Number(t.consumo) || 0 },
      { rotulo: `Limpezas (${qtd}/mês)`, valor: qtd * (Number(t.valorLimpeza) || 0) },
      { rotulo: "Taxa pet", valor: Number(t.taxaPet) || 0 },
    ],
    meses: Number.isFinite(dias) && dias > 0 ? dias / DIAS_DO_MES : t.meses,
    unicos: [{ rotulo: ROTULO_PREPARACAO, valor: Number(t.limpezaUnica) || 0 }],
  });
}

/**
 * E562: o preço da proposta em DIAS exatos, pela regra única (totalDaEstadia): "R$ 3.500,00 × 43 dias ÷ 30 + 6 limpezas
 * R$ 600,00 + preparação R$ 250,00 = R$ 5.866,67". O total por mês e as parcelas do mês seguem as mesmas.
 */
function precoDaPropostaEmDias(t: TermosPreco, dias: number): PrecoRotulado {
  const qtd = Math.round(Number(t.limpezasMes) || 0);
  const base = precoRotulado({
    mensal: t.valorMensal,
    extrasMes: [
      { rotulo: "Condomínio", valor: Number(t.condominio) || 0 },
      { rotulo: "Consumo estimado", valor: Number(t.consumo) || 0 },
      { rotulo: `Limpezas (${qtd}/mês)`, valor: qtd * (Number(t.valorLimpeza) || 0) },
      { rotulo: "Taxa pet", valor: Number(t.taxaPet) || 0 },
    ],
    unicos: [{ rotulo: ROTULO_PREPARACAO, valor: Number(t.limpezaUnica) || 0 }],
  });
  const est = totalDaEstadia({
    dias,
    mensal: t.valorMensal,
    condominio: t.condominio,
    consumo: t.consumo,
    taxaPet: t.taxaPet,
    limpezasMes: t.limpezasMes,
    valorLimpeza: t.valorLimpeza,
    limpezasPacote: t.limpezasPacote ?? null,
    limpezaUnica: t.limpezaUnica,
  });
  const partes = [`${formatBRLExato(est.recorrenteMes)} × ${dias} dias ÷ ${DIAS_DO_MES}`];
  if (est.valorPacote > 0) partes.push(`${est.limpezasPacote} ${est.limpezasPacote === 1 ? "limpeza" : "limpezas"} ${formatBRLExato(est.valorPacote)}`);
  partes.push(...base.unicos.map((u) => `${u.rotulo.toLowerCase()} ${formatBRLExato(u.valor)}`));
  return { ...base, meses: mesesDeReferencia(dias), totalContrato: est.total, conta: `${partes.join(" + ")} = ${formatBRLExato(est.total)}` };
}

/** Proposta aceita como o Fechamento a recebe: valor mensal, meses e, quando houver, os termos da versão acordada. */
export interface AcordoDoFechamento {
  valorMensal: number;
  meses: number;
  termos?: Omit<TermosPreco, "valorMensal" | "meses"> | null;
}

/**
 * PROP-2 — preço do FECHAMENTO. Com proposta aceita, o preço DA PROPOSTA (o mesmo total por mês e do contrato que as
 * duas partes aceitaram, com a conta aberta). Sem proposta, o do anúncio (as mesmas parcelas do cartão).
 * Substitui a mistura antiga (valor acordado + extras ATUAIS do anúncio), que mostrava um total que ninguém aceitou.
 */
export function precoDoFechamento(
  property: CamposTotalMes & Partial<Pick<Property, "prepFee" | "checkoutCleaningEnabled" | "checkoutCleaningFee">>,
  acordo: AcordoDoFechamento | null | undefined,
  meses: number,
): PrecoRotulado {
  if (acordo?.termos) return precoDaProposta({ ...acordo.termos, valorMensal: acordo.valorMensal, meses: acordo.meses });
  if (acordo && acordo.valorMensal > 0) return precoDoImovel({ ...property, monthlyPrice: acordo.valorMensal }, acordo.meses);
  return precoDoImovel(property, meses);
}

/** 1º pagamento: o total do 1º mês (aluguel + contas do mês) + a limpeza de preparação. A caução fica fora (ao lado). */
export function primeiroPagamentoDoPreco(p: Pick<PrecoRotulado, "totalPorMes" | "unicos">): number {
  return centavos(p.totalPorMes + p.unicos.filter((u) => u.rotulo === ROTULO_PREPARACAO).reduce((s, u) => s + u.valor, 0));
}

/** Uma parcela do mês pelo começo do rótulo (ex.: "Consumo", "Água") — 0 quando não há. */
export function parcelaDoMes(p: Pick<PrecoRotulado, "parcelasMes">, ...comecos: string[]): number {
  return p.parcelasMes.filter((x) => comecos.some((c) => x.rotulo.startsWith(c))).reduce((s, x) => s + x.valor, 0);
}
