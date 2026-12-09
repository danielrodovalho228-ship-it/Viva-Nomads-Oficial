/*
  E294 — cálculo ÚNICO do imóvel (funde o Simulador de rentabilidade e a Calculadora de ROI). "A Viva só conecta"
  (diretriz do Daniel de 31/10): todo número da conta é o que o dono digitou. Nada de padrão de mercado nem de valor
  de exemplo — campo vazio vale 0, e sem valor mensal e meses ocupados não há resultado. A única coisa que vem da
  Viva é a taxa de serviço da faixa (o preço dela, pela regra única de cobranca/regra.ts).
  As contas são as MESMAS de antes (lib/simulador.ts): o mobiliado sai de liquidoMobiliadoAnual (rentabilidade e
  comparação usam a mesma base) e o tradicional de liquidoTradicionalAnual, sempre com os números do dono.
*/
import { formatBRL, numBR } from "./utils.ts";
import {
  contratosPorAno,
  simularROI,
  simularRentabilidade,
  type Cobranca,
  type ResultadoRentabilidade,
  type ResultadoROI,
} from "./simulador.ts";

export interface TradicionalDigitado {
  /** Valor mensal do contrato tradicional, sem mobília (R$). Sem ele (0), não há comparação. */
  valorMensal: number;
  /** Meses vazios por ano no tradicional (0..12). */
  mesesVazios: number;
  /** Taxa de administração da imobiliária (%, 0..100). */
  taxaAdmPct: number;
  /** 1 valor mensal de intermediação a cada N meses de contrato; 0 = a imobiliária não cobra. */
  intermediacaoACadaMeses: number;
}

export interface EntradaImovel {
  valorMensal: number;
  condoIptu: number;
  condoCobranca: Cobranca;
  contas: number;
  contasCobranca: Cobranca;
  /** Meses ocupados no ano (1..12). */
  mesesOcupados: number;
  /** Prazo médio por contrato (meses); 0 = não informado (só some a estimativa de contratos por ano). */
  prazoMedioMeses: number;
  /** Valor do imóvel (R$), opcional: rentabilidade sobre o imóvel. */
  valorImovel: number;
  /** Investimento na mobília (R$): base da reposição, do payback e do ROI. */
  investimentoMobilia: number;
  /** Reposição e desgaste da mobília (% do investimento por ano, 0..100). */
  reposicaoPct: number;
  tradicional: TradicionalDigitado;
  /** Rendimento anual se o investimento ficasse aplicado (%, 0..100); 0 = não comparar. */
  rendimentoPct: number;
  /** E1361: quanto o valor mensal pode variar nos cenários (%, 0..100); 0 = o valor não varia (nada inventado). */
  variacaoValorPct: number;
}

export interface CenarioCalculado {
  nome: string;
  mesesOcupados: number;
  /** E1361: o valor mensal do cenário (R$ inteiros): o do dono × (1 ∓ variação digitada). */
  valorMensal: number;
  /** E1361: a variação aplicada ao valor (−1..1); 0 = o valor do dono. */
  variacaoValor: number;
  /** E1361: o dono digitou uma variação do valor (senão, as premissas dizem que o valor não varia). */
  variacaoInformada: boolean;
  /** E1361: meses vazios por troca de contrato (2 casas); null sem o prazo médio digitado. */
  vazioEntreContratosMeses: number | null;
  liquidaAnual: number;
  ganhoAdicionalAnual: number | null;
  /** E1361: payback do cenário (mesma conta); null sem tradicional ou se não se paga. */
  paybackMeses: number | null;
}

/** E1361: o ponto em que a mobília se paga. meses 0 = imediato (sem investimento). */
export interface MobiliaSePaga {
  meses: number;
  ano: number;
  mesDoAno: number;
}

/** E1361: uma linha da tabela acumulada. */
export interface LinhaAcumulada {
  ano: number;
  /** Líquido do mobiliado acumulado, já sem o investimento na mobília. */
  mobiliado: number;
  tradicional: number;
  diferenca: number;
  /** A mobília já se pagou neste ano (o mobiliado alcançou o tradicional). */
  sePagou: boolean;
}

/** E1361: a tabela acumulada mostra no mínimo 3 anos e vai até ao ano em que a mobília se paga, com este teto. */
export const ANOS_MAX_TABELA = 10;

export interface ResultadoImovel {
  /** Há o mínimo para calcular: valor mensal e meses ocupados digitados. */
  pronto: boolean;
  rentabilidade: ResultadoRentabilidade;
  /** Contratos por ano, só com o prazo médio informado. */
  contratosPorAno: number | null;
  /** Comparação com o tradicional: só com o valor mensal do tradicional digitado. */
  comparacao: ResultadoROI | null;
  cenarios: CenarioCalculado[];
  /** E1361: quando a mobília se paga (só com o tradicional digitado e ganho > 0). */
  mobiliaSePaga: MobiliaSePaga | null;
  /** E1361: o acumulado ano a ano (vazio sem o tradicional). */
  tabelaAcumulada: LinhaAcumulada[];
}

/**
 * Cenários a partir do número do dono: 2 meses a menos, o dele e 2 a mais, dentro de 1..12 (o campo aceita 1..12).
 * E1361: e o valor mensal a variar pela variação que o DONO digitou (0..1): para baixo no Conservador, para cima no
 * Otimista. Sem variação digitada, o fator é 1 nos três — nenhum número de fora.
 */
export function cenariosDoDono(mesesOcupados: number, variacao = 0): { nome: string; mesesOcupados: number; fatorValor: number }[] {
  const m = Math.min(12, Math.max(1, Math.round(mesesOcupados)));
  const v = Math.min(1, Math.max(0, Number.isFinite(variacao) ? variacao : 0));
  return [
    { nome: "Conservador", mesesOcupados: Math.max(1, m - 2), fatorValor: 1 - v },
    { nome: "Realista", mesesOcupados: m, fatorValor: 1 },
    { nome: "Otimista", mesesOcupados: Math.min(12, m + 2), fatorValor: 1 + v },
  ];
}

/**
 * E1361: tempo vazio entre contratos = meses vazios do ano ÷ trocas de contrato no ano (contratos = ocupados ÷ prazo).
 * Com menos de 1 contrato no ano, o vazio do ano é uma troca só. Sem prazo digitado, não há número (null).
 */
export function vazioEntreContratos(mesesOcupados: number, prazoMedioMeses: number): number | null {
  if (!(prazoMedioMeses > 0) || !(mesesOcupados > 0)) return null;
  const trocas = Math.max(1, contratosPorAno(mesesOcupados, prazoMedioMeses));
  return Math.round(((12 - Math.min(12, mesesOcupados)) / trocas) * 100) / 100;
}

/**
 * E1361: as premissas de um cenário, à vista — o que muda nele em relação ao número do dono (o Realista):
 * ocupação, vazio entre contratos e valor mensal. PROPOSTA DE TEXTO.
 */
export function premissasDoCenario(c: CenarioCalculado, base: CenarioCalculado): string[] {
  const dm = c.mesesOcupados - base.mesesOcupados;
  const ocup = dm === 0 ? "o seu número" : `${Math.abs(dm)} a ${dm < 0 ? "menos" : "mais"} que o seu número`;
  const vazio =
    c.vazioEntreContratosMeses === null
      ? "informe o prazo médio por contrato"
      : c.vazioEntreContratosMeses === 0
        ? "nenhum"
        : `≈ ${numBR(c.vazioEntreContratosMeses, 1)} ${c.vazioEntreContratosMeses < 2 ? "mês" : "meses"} por troca`;
  const pctTxt = numBR(Math.abs(c.variacaoValor) * 100, 0);
  const valor =
    c.variacaoValor === 0
      ? c.variacaoInformada
        ? "o seu valor"
        : "o seu valor; sem variação informada"
      : `${pctTxt}% ${c.variacaoValor < 0 ? "abaixo" : "acima"} do seu valor`;
  return [
    `Ocupação: ${c.mesesOcupados} ${c.mesesOcupados === 1 ? "mês" : "meses"} por ano (${ocup})`,
    `Vazio entre contratos: ${vazio}`,
    `Valor mensal: ${formatBRL(c.valorMensal)} (${valor})`,
  ];
}

const num = (v: number) => (Number.isFinite(v) && v > 0 ? v : 0);
const pct = (v: number) => Math.min(1, num(v) / 100);

/** Uma entrada vazia: tudo 0 (cobranças "à parte", o caso comum, que não acrescenta custo nenhum). */
export function entradaVazia(): EntradaImovel {
  return {
    valorMensal: 0,
    condoIptu: 0,
    condoCobranca: "aparte",
    contas: 0,
    contasCobranca: "aparte",
    mesesOcupados: 0,
    prazoMedioMeses: 0,
    valorImovel: 0,
    investimentoMobilia: 0,
    reposicaoPct: 0,
    tradicional: { valorMensal: 0, mesesVazios: 0, taxaAdmPct: 0, intermediacaoACadaMeses: 0 },
    rendimentoPct: 0,
    variacaoValorPct: 0,
  };
}

export function calcularImovel(e: EntradaImovel, taxa: number): ResultadoImovel {
  const meses = Math.min(12, Math.round(num(e.mesesOcupados)));
  const pronto = num(e.valorMensal) > 0 && meses > 0;
  const rentabilidadeDe = (m: number, valor = num(e.valorMensal)) =>
    simularRentabilidade(
      {
        aluguelMensal: valor,
        condoIptu: num(e.condoIptu),
        contas: num(e.contas),
        mesesOcupados: m,
        prazoMedioMeses: Math.max(1, num(e.prazoMedioMeses)),
        condoCobranca: e.condoCobranca,
        contasCobranca: e.contasCobranca,
        valorImovel: num(e.valorImovel),
        investimentoMobilia: num(e.investimentoMobilia),
        reposicaoAnualPct: pct(e.reposicaoPct),
      },
      taxa,
      0,
    );
  const comTradicional = num(e.tradicional.valorMensal) > 0;
  const comparacaoDe = (m: number, valor = num(e.valorMensal)): ResultadoROI | null =>
    comTradicional
      ? simularROI(
          {
            investimentoMobiliar: num(e.investimentoMobilia),
            aluguelVazio: num(e.tradicional.valorMensal),
            aluguelMobiliado: valor,
            mesesOcupados: m,
            prazoMedioMeses: Math.max(1, num(e.prazoMedioMeses)),
            contasMensais: num(e.contas),
            reposicaoAnualPct: pct(e.reposicaoPct),
            condoIptu: num(e.condoIptu),
            condoCobranca: e.condoCobranca,
            contasCobranca: e.contasCobranca,
            // Sempre os números do dono — nunca os padrões de mercado da lib (campo vazio = 0).
            mesesVaziosTradicional: Math.min(12, Math.round(num(e.tradicional.mesesVazios))),
            taxaAdmTradicional: pct(e.tradicional.taxaAdmPct),
            intermediacaoACadaMeses: Math.round(num(e.tradicional.intermediacaoACadaMeses)),
            rendimentoAplicacaoPct: num(e.rendimentoPct) > 0 ? pct(e.rendimentoPct) : undefined,
          },
          taxa,
          0,
        )
      : null;
  const rentabilidade = rentabilidadeDe(meses);
  const comparacao = pronto ? comparacaoDe(meses) : null;
  const variacao = pct(e.variacaoValorPct);
  const cenarios: CenarioCalculado[] = pronto
    ? cenariosDoDono(meses, variacao).map((c) => {
        const valor = Math.round(num(e.valorMensal) * c.fatorValor);
        const cmp = comparacaoDe(c.mesesOcupados, valor);
        return {
          nome: c.nome,
          mesesOcupados: c.mesesOcupados,
          valorMensal: valor,
          variacaoValor: Math.round((c.fatorValor - 1) * 10000) / 10000,
          variacaoInformada: variacao > 0,
          vazioEntreContratosMeses: vazioEntreContratos(c.mesesOcupados, num(e.prazoMedioMeses)),
          liquidaAnual: rentabilidadeDe(c.mesesOcupados, valor).receitaLiquidaAnual,
          ganhoAdicionalAnual: cmp?.ganhoAdicionalAnual ?? null,
          paybackMeses: cmp ? cmp.paybackMeses : null,
        };
      })
    : [];
  return {
    pronto,
    rentabilidade,
    contratosPorAno: num(e.prazoMedioMeses) > 0 && meses > 0 ? contratosPorAno(meses, num(e.prazoMedioMeses)) : null,
    comparacao,
    cenarios,
    mobiliaSePaga: mobiliaSePagaDe(comparacao),
    tabelaAcumulada: tabelaAcumuladaDe(comparacao, num(e.investimentoMobilia)),
  };
}

/** E1361: o ponto em que a mobília se paga, pela conta do payback (meses) — e em que ano e mês do ano cai. */
export function mobiliaSePagaDe(c: ResultadoROI | null): MobiliaSePaga | null {
  if (!c || c.paybackMeses === null) return null;
  const meses = c.paybackMeses;
  if (meses === 0) return { meses: 0, ano: 0, mesDoAno: 0 };
  const ano = Math.ceil(meses / 12);
  return { meses, ano, mesDoAno: meses - (ano - 1) * 12 };
}

/**
 * E1361: o acumulado ano a ano — as mesmas contas do gráfico (mobiliado = líquido × anos − investimento; tradicional =
 * líquido × anos), 3 anos no mínimo e até ao ano em que a mobília se paga, com o teto ANOS_MAX_TABELA.
 */
export function tabelaAcumuladaDe(c: ResultadoROI | null, investimento: number): LinhaAcumulada[] {
  if (!c) return [];
  const anoQueSePaga = c.paybackMeses === null ? ANOS_MAX_TABELA : Math.ceil(c.paybackMeses / 12);
  const anos = Math.min(ANOS_MAX_TABELA, Math.max(3, anoQueSePaga));
  return Array.from({ length: anos }, (_, i) => {
    const ano = i + 1;
    const mobiliado = Math.round(c.netMobiliadoAnual * ano - investimento);
    const tradicional = Math.round(c.netVazioAnual * ano);
    const diferenca = mobiliado - tradicional;
    return { ano, mobiliado, tradicional, diferenca, sePagou: diferenca >= 0 };
  });
}
