/*
  E1471, fatia 3 (ferramentas do proprietário, mockups aprovados pelo Daniel em 12/12/2026): as contas das ferramentas
  do dia a dia. PURO (sem React, sem banco). Os gráficos desenham-se dos números reais da conta — os pagamentos
  registrados nos contratos dela e os recibos que a Viva gerou para ela —, nunca de médias de outros.
*/
import { contaComoRecebido, type Recibo } from "../recibos/regras.ts";

const ROTULOS = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"] as const;

export interface MesDoGrafico {
  /** aaaa-mm */
  mes: string;
  /** "jan" … "dez" */
  rotulo: string;
  valor: number;
  /** Mês sem nada registrado: aparece no gráfico como mês vazio, nunca escondido. */
  vazio: boolean;
}

const centavos = (n: number) => Math.round((Number.isFinite(n) && n > 0 ? n : 0) * 100);
const mesDe = (ano: number, m: number) => `${ano}-${String(m).padStart(2, "0")}`;
const doMes = (mes: string, c: number): MesDoGrafico => ({ mes, rotulo: ROTULOS[Number(mes.slice(5, 7)) - 1], valor: c / 100, vazio: c === 0 });

export interface ContratoParaGanhos {
  status: string;
  pagamentos: readonly { tipo: string; valor: number; dataPagamento: string }[];
}

/**
 * Ganhos: os 6 meses até o corrente (de hoje em Brasília), com a soma dos aluguéis registrados em cada mês, pela data
 * do pagamento. A mesma regra do "registrado no ano" da casa (reforma/enquadramento.ts): só aluguel (a caução é
 * garantia, não ganho) e fora os contratos cancelados.
 */
export function seisMesesDeGanhos(contratos: readonly ContratoParaGanhos[], hojeISO: string): MesDoGrafico[] {
  const ano = Number(hojeISO.slice(0, 4));
  const m = Number(hojeISO.slice(5, 7));
  const meses = Array.from({ length: 6 }, (_, i) => {
    const k = m - 5 + i;
    return k >= 1 ? mesDe(ano, k) : mesDe(ano - 1, k + 12);
  });
  const soma = new Map(meses.map((x) => [x, 0]));
  for (const c of contratos) {
    if (c.status === "cancelado") continue;
    for (const p of c.pagamentos) {
      const k = p.dataPagamento.slice(0, 7);
      if (p.tipo === "aluguel" && soma.has(k)) soma.set(k, soma.get(k)! + centavos(p.valor));
    }
  }
  return meses.map((x) => doMes(x, soma.get(x)!));
}

/**
 * O gráfico do ano do resumo do mês: os 12 meses do ano com a soma dos recibos que contam como recebido (a mesma regra
 * do resumo para o Carnê-Leão e do informe anual: recibo de locação, não anulado; a caução fica fora).
 */
export function anoDosRecibos(recibos: readonly Recibo[], ano: number): MesDoGrafico[] {
  const soma = Array.from({ length: 12 }, () => 0);
  for (const r of recibos) {
    if (!contaComoRecebido(r) || r.data.slice(0, 4) !== String(ano)) continue;
    const i = Number(r.data.slice(5, 7)) - 1;
    if (i >= 0 && i < 12) soma[i] += centavos(r.valor);
  }
  return soma.map((c, i) => doMes(mesDe(ano, i + 1), c));
}

/** Recibos e notas: a regra dita na tela (um recibo de locação para cada pagamento que o morador confirma). */
export const UM_RECIBO_POR_PAGAMENTO = "Um recibo para cada pagamento confirmado pelo morador, com o número e o código de conferência.";

/**
 * Agenda, antes de escolher o imóvel: o aviso do link novo do calendário (E2411) já à vista.
 * PROPOSTA DE TEXTO (vai ao coordenador no PR).
 */
export const AVISO_LINK_NA_AGENDA = "Cada imóvel tem o seu link de calendário. Se gerar outro, o antigo deixa de funcionar: cole o novo nos sites onde usava o antigo.";
