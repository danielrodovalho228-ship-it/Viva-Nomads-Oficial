/*
  E1471, fatia 2 (ferramentas do proprietário, mockups aprovados em 12/12/2026): as contas das ferramentas de decidir.
  Nenhuma conta nova de dinheiro: o ano mês a mês reparte a MESMA conta do líquido do simulador (lib/simulador.ts), a
  curva da mobília é a do payback (simularROI) e os impostos são os de lib/tax.ts. Os números saem só do que o dono
  digita (ou do anúncio dele) — nunca de médias de outros. PURO.
*/
import { calcularImovel, type EntradaImovel } from "../calculo-imovel.ts";
import type { ResultadoROI } from "../simulador.ts";
import { FAIXAS_COMISSAO_PADRAO, faixaPorImoveisAtivos, pctTexto, proximaFaixa, rotuloFaixaTaxa, taxaPublicaTexto } from "../cobranca/regra.ts";
import { CARTEIRAS_MINIMO_IMOVEIS } from "../../config/planos.ts";
import { simulateTax } from "../tax.ts";

const num = (v: number) => (Number.isFinite(v) && v > 0 ? v : 0);

/* ── Simulador: o ano mês a mês ── */

export const MESES_CURTOS = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"] as const;

export interface MesDoAno {
  rotulo: (typeof MESES_CURTOS)[number];
  /** O líquido do mês (R$). No mês vazio é o que o dono paga sem morador (≤ 0). */
  valor: number;
  vazio: boolean;
}

/**
 * O ano mês a mês: os meses ocupados que o dono digitou primeiro, os vazios depois (à vista, nunca escondidos). A soma
 * dos 12 meses é o líquido do ano do simulador: o mês ocupado tem o valor menos a taxa (e o condomínio/as contas quando
 * estão incluídos no valor); o mês vazio paga o condomínio; a reposição da mobília reparte-se pelos 12.
 */
export function anoMesAMes(e: EntradaImovel, taxa: number): MesDoAno[] {
  const ocupados = Math.min(12, Math.round(num(e.mesesOcupados)));
  const valor = num(e.valorMensal);
  const condo = num(e.condoIptu);
  const contas = num(e.contas);
  const reposicaoMes = calcularImovel(e, taxa).rentabilidade.reposicaoAnual / 12;
  const condoIncluido = e.condoCobranca === "incluido";
  const contasIncluidas = e.contasCobranca === "incluido";
  return MESES_CURTOS.map((rotulo, i) => {
    const vazio = i >= ocupados || valor === 0;
    const bruto = vazio ? -condo : valor - Math.max(0, taxa) * valor - (condoIncluido ? condo : 0) - (contasIncluidas ? contas : 0);
    return { rotulo, valor: Math.round(bruto - reposicaoMes), vazio };
  });
}

/* ── Simulador: a escada da taxa, dita ── */

export interface EscadaDaTaxa {
  degraus: { rotulo: string; taxa: string; atual: boolean }[];
  frase: string;
}

const imoveisTexto = (n: number) => `${n} ${n === 1 ? "imóvel ativo" : "imóveis ativos"}`;

/** PROPOSTA DE TEXTO: a linha da carteira (a partir de 20 imóveis nenhum texto promete percentual — ORDEM-DUET-534). */
export const CONDICAO_COMBINADA = "Condição combinada com a Viva";

export function escadaDaTaxa(imoveisAtivos: number): EscadaDaTaxa {
  const n = Math.max(1, Math.floor(num(imoveisAtivos)) || 1);
  const carteira = n >= CARTEIRAS_MINIMO_IMOVEIS;
  const atual = faixaPorImoveisAtivos(n);
  const degraus = [
    ...FAIXAS_COMISSAO_PADRAO.map((f) => ({ rotulo: rotuloFaixaTaxa(f, true), taxa: taxaPublicaTexto(f), atual: !carteira && f === atual })),
    { rotulo: `${CARTEIRAS_MINIMO_IMOVEIS} imóveis ou mais`, taxa: CONDICAO_COMBINADA, atual: carteira },
  ];
  if (carteira) return { degraus, frase: `Com ${imoveisTexto(n)}, a condição é combinada com a Viva.` };
  const prox = proximaFaixa(n);
  const base = `Com ${imoveisTexto(n)}, a taxa de serviço é de ${taxaPublicaTexto(atual)} por contrato fechado`;
  const frase = prox ? `${base}. Com mais ${prox.faltam}, cai para ${pctTexto(prox.taxa)}.` : `${base}. A partir de ${CARTEIRAS_MINIMO_IMOVEIS} imóveis, a condição é combinada com a Viva.`;
  return { degraus, frase };
}

/* ── Retorno da mobília: a curva de quando se paga ── */

export interface CurvaMobilia {
  /** Saldo acumulado (R$) mês a mês: −investimento + ganho a mais sobre o tradicional × meses. */
  pontos: { mes: number; acumulado: number }[];
  /** O mês em que se paga — o mesmo payback do simulador; null se não se paga. */
  pagaNoMes: number | null;
}

/** Até onde a curva vai, no máximo (10 anos, o teto da tabela acumulada do simulador). */
export const MESES_MAX_CURVA = 120;

export function curvaDaMobilia(comparacao: ResultadoROI | null, investimento: number): CurvaMobilia | null {
  if (!comparacao) return null;
  const inv = num(investimento);
  const ganhoMes = comparacao.ganhoAdicionalAnual / 12;
  const pagaNoMes = comparacao.paybackMeses;
  const ate = Math.min(MESES_MAX_CURVA, Math.max(12, (pagaNoMes ?? 0) + 6));
  const pontos = Array.from({ length: ate + 1 }, (_, mes) => ({ mes, acumulado: Math.round(-inv + ganhoMes * mes) }));
  return { pontos, pagaNoMes };
}

/* ── Retorno da mobília: a conta simples da tela 3 (Pista 4, ronda 7) ── */

export interface RetornoSimplesMobilia {
  custo: number;
  /** O mês em que o aluguel a mais acumulado cobre o custo. */
  pagaNoMes: number;
  /** O aluguel a mais acumulado em 3 anos (36 meses). */
  emTresAnos: number;
  /** O aluguel a mais acumulado, mês a mês (do 1.º até 2 meses depois do retorno, pelo menos um ano). */
  barras: { mes: number; acumulado: number; paga: boolean }[];
}

/**
 * A conta simples que a tela diz: o custo da mobília dividido pelo aluguel a mais de cada mês (sem contar a ocupação
 * maior que o nível costuma trazer). Os dois números são os que o dono digita; sem eles, nada.
 */
export function retornoSimplesDaMobilia(e: { custo: number; aluguelAMaisMes: number }): RetornoSimplesMobilia | null {
  const custo = num(e.custo);
  const mais = num(e.aluguelAMaisMes);
  if (custo === 0 || mais === 0) return null;
  const pagaNoMes = Math.ceil(custo / mais);
  const ate = Math.min(MESES_MAX_CURVA, Math.max(12, pagaNoMes + 2));
  const barras = Array.from({ length: ate }, (_, i) => ({ mes: i + 1, acumulado: Math.round(mais * (i + 1)), paga: i + 1 === pagaNoMes }));
  return { custo, pagaNoMes, emTresAnos: Math.round(mais * 36), barras };
}

/* ── Impostos PF ou PJ (a cara nova da ferramenta que já existe; sem a camada IBS/CBS) ── */

export const AVISO_CONTADOR =
  "É uma estimativa com as regras gerais do imposto de renda e do lucro presumido, a partir dos números que você digitou. Antes de decidir, confirme com o seu contador.";

export interface EntradaImpostos {
  valorMensal: number;
  imoveis: number;
  deducoesMensais: number;
  outrosRendimentosMensais: number;
  /** O custo anual de manter a empresa, digitado pelo dono (contador, taxas, certificado). */
  custoEmpresaAnual: number;
}

export interface ResultadoImpostos {
  estimativa: true;
  linhas: { id: "receita" | "imposto" | "aliquota" | "custoEmpresa" | "total"; rotulo: string; pf: number; pj: number; formato: "brl" | "pct" }[];
  /** O que sai do bolso no ano em cada caminho (imposto + custo da empresa). */
  barras: { pf: number; pj: number };
  compensa: "pf" | "pj";
  /** Quanto o caminho que compensa poupa no ano. */
  diferencaAnual: number;
  /** O que sobra no ano em cada caminho: o valor recebido menos o que sai do bolso (tela 4). */
  sobraNoAno: { pf: number; pj: number };
  /** O imposto estimado de um mês, em cada caminho. */
  impostoMes: { pf: number; pj: number };
  /** O custo da empresa (contador, taxas) num mês, como o dono digitou por ano. */
  contadorMes: number;
}

export function impostosPFPJ(e: EntradaImpostos): ResultadoImpostos {
  const r = simulateTax({
    monthlyRent: num(e.valorMensal),
    propertyCount: Math.floor(num(e.imoveis)),
    monthlyDeductions: num(e.deducoesMensais),
    otherMonthlyIncome: num(e.outrosRendimentosMensais),
    pjAnnualCost: num(e.custoEmpresaAnual),
  });
  const totalPF = r.pfAnnualTax;
  const totalPJ = r.pjAnnualTax + r.pjAnnualCost;
  return {
    estimativa: true,
    linhas: [
      { id: "receita", rotulo: "Valor mensal recebido no ano", pf: r.annualRevenue, pj: r.annualRevenue, formato: "brl" },
      { id: "imposto", rotulo: "Imposto estimado no ano", pf: r.pfAnnualTax, pj: r.pjAnnualTax, formato: "brl" },
      { id: "aliquota", rotulo: "Alíquota efetiva", pf: r.pfRate, pj: r.annualRevenue > 0 ? r.pjRate : 0, formato: "pct" },
      { id: "custoEmpresa", rotulo: "Custo de manter a empresa", pf: 0, pj: r.pjAnnualCost, formato: "brl" },
      { id: "total", rotulo: "Sai do seu bolso no ano", pf: totalPF, pj: totalPJ, formato: "brl" },
    ],
    barras: { pf: totalPF, pj: totalPJ },
    compensa: r.recommendation,
    diferencaAnual: Math.abs(totalPF - totalPJ),
    sobraNoAno: { pf: r.annualRevenue - totalPF, pj: r.annualRevenue - totalPJ },
    impostoMes: { pf: Math.round(r.pfAnnualTax / 12), pj: Math.round(r.pjAnnualTax / 12) },
    contadorMes: Math.round(r.pjAnnualCost / 12),
  };
}
