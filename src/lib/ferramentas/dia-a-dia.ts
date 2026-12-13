/*
  E1471, fatia 3 (ferramentas do proprietário, mockups aprovados pelo Daniel em 12/12/2026): as contas das ferramentas
  do dia a dia. PURO (sem React, sem banco). Os gráficos desenham-se dos números reais da conta — os pagamentos
  registrados nos contratos dela e os recibos que a Viva gerou para ela —, nunca de médias de outros.
*/
import { contaComoRecebido, type Recibo } from "../recibos/regras.ts";
import { prazoManutencao, type UrgenciaManutencao } from "../../config/atendimento.ts";
import { diaBrasilia } from "../agenda.ts";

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

/* ── Pista 4, ronda 7: conformidade das telas 5 a 8 com o mockup ── */

const NOMES_DOS_MESES = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"] as const;

/** "2026-12" → "Dezembro". */
export function nomeDoMes(mes: string): string {
  return NOMES_DOS_MESES[Number(mes.slice(5, 7)) - 1] ?? mes;
}

export interface ContratoDoMes {
  id: string;
  propertyId: string;
  propertyTitle: string;
  status: string;
  blocos: readonly { id: string; inicio: string; fim: string; valor: number }[];
  pagamentos: readonly { tipo: string; valor: number; dataPagamento: string; blocoId: string | null }[];
  caucao?: { chave: string; valor: number } | null;
}

export interface MesDosGanhos {
  /** aaaa-mm */
  mes: string;
  /** Aluguéis registrados no mês, somados. */
  total: number;
  /** Casa a casa, do maior valor ao menor. */
  casas: { propertyId: string; titulo: string; valor: number }[];
  /** Cauções recebidas e ainda em custódia do proprietário: garantia do morador, não ganho. */
  caucoesEmCustodia: number;
  contratosComCaucao: number;
}

/**
 * Ganhos, tela 5 do mockup: o mês corrente casa a casa. A mesma regra dos 6 meses (só aluguel, pela data do pagamento,
 * fora os contratos cancelados). A caução entra à parte, como garantia: só a recebida (em custódia do proprietário).
 */
export function mesDosGanhos(contratos: readonly ContratoDoMes[], hojeISO: string): MesDosGanhos {
  const mes = hojeISO.slice(0, 7);
  const casas = new Map<string, { propertyId: string; titulo: string; c: number }>();
  let total = 0;
  let caucao = 0;
  let comCaucao = 0;
  for (const k of contratos) {
    if (k.status === "cancelado") continue;
    for (const p of k.pagamentos) {
      if (p.tipo !== "aluguel" || p.dataPagamento.slice(0, 7) !== mes) continue;
      const c = centavos(p.valor);
      total += c;
      const casa = casas.get(k.propertyId) ?? { propertyId: k.propertyId, titulo: k.propertyTitle, c: 0 };
      casa.c += c;
      casas.set(k.propertyId, casa);
    }
    if (k.caucao?.chave === "recebida" && k.caucao.valor > 0) {
      caucao += centavos(k.caucao.valor);
      comCaucao++;
    }
  }
  return {
    mes,
    total: total / 100,
    casas: [...casas.values()].sort((a, b) => b.c - a.c).map((x) => ({ propertyId: x.propertyId, titulo: x.titulo, valor: x.c / 100 })),
    caucoesEmCustodia: caucao / 100,
    contratosComCaucao: comCaucao,
  };
}

/** O subtítulo dos Ganhos: o mês, quantas casas, e por onde passa o dinheiro (direto do morador, nunca pela Viva). */
export function subtituloDoMes(mes: string, nCasas: number): string {
  const nome = nomeDoMes(mes);
  const direto = "O valor vai direto do morador para você; a Viva não recebe o aluguel.";
  if (nCasas <= 0) return `${nome}: nenhum aluguel registrado ainda neste mês. ${direto}`;
  return `${nome}, ${nCasas === 1 ? "na 1 casa" : `nas ${nCasas} casas`}. ${direto}`;
}

export interface ProximoBloco {
  contratoId: string;
  titulo: string;
  /** AAAA-MM-DD: o dia em que o bloco começa. */
  data: string;
  valor: number;
}

/** "A seguir" dos Ganhos: os blocos que ainda vão começar e não têm aluguel registrado, do mais perto ao mais longe. */
export function aSeguir(contratos: readonly ContratoDoMes[], hojeISO: string, limite = 3): ProximoBloco[] {
  const hoje = hojeISO.slice(0, 10);
  const lista: ProximoBloco[] = [];
  for (const k of contratos) {
    if (k.status === "cancelado") continue;
    const pagos = new Set(k.pagamentos.filter((p) => p.tipo === "aluguel" && p.blocoId).map((p) => p.blocoId));
    for (const b of k.blocos) {
      if (!b.inicio || b.inicio.slice(0, 10) < hoje || pagos.has(b.id)) continue;
      lista.push({ contratoId: k.id, titulo: k.propertyTitle, data: b.inicio.slice(0, 10), valor: b.valor });
    }
  }
  return lista.sort((a, b) => a.data.localeCompare(b.data)).slice(0, limite);
}

const DIA_MS = 86_400_000;
const somaDias = (dia: string, n: number) => new Date(Date.parse(`${dia}T12:00:00Z`) + n * DIA_MS).toISOString().slice(0, 10);

interface ItemDaSemana {
  tipo: string;
  quando: string;
  status?: string;
}

/** Agenda, "Esta semana": o que cai de hoje a 6 dias (o dia em Brasília), em ordem. */
export function estaSemana<T extends ItemDaSemana>(itens: readonly T[], hojeISO: string): T[] {
  const de = hojeISO.slice(0, 10);
  const ate = somaDias(de, 6);
  const dia = (i: T) => diaBrasilia(i.quando) ?? i.quando.slice(0, 10);
  return itens.filter((i) => dia(i) >= de && dia(i) <= ate).sort((a, b) => dia(a).localeCompare(dia(b)) || a.quando.localeCompare(b.quando));
}

/** O ponto vermelho da Agenda: a visita pedida, que espera o proprietário confirmar ou pedir outro horário. */
export function precisaDeDecisao(i: ItemDaSemana): boolean {
  return i.tipo === "visita" && i.status === "pedido";
}

/**
 * Resumo do mês: as noites ocupadas no mês, pelos blocos (`fim` é a última noite, E1089), fora os contratos
 * cancelados. A mesma noite da mesma casa conta uma vez só.
 */
export function noitesOcupadas(contratos: readonly { propertyId: string; status: string; blocos: readonly { inicio: string; fim: string }[] }[], mes: string): number {
  const noites = new Set<string>();
  for (const k of contratos) {
    if (k.status === "cancelado") continue;
    for (const b of k.blocos) {
      if (!b.inicio || !b.fim) continue;
      let d = b.inicio.slice(0, 10) < `${mes}-01` ? `${mes}-01` : b.inicio.slice(0, 10);
      const fim = b.fim.slice(0, 10);
      while (d <= fim && d.slice(0, 7) === mes) {
        noites.add(`${k.propertyId}|${d}`);
        d = somaDias(d, 1);
      }
    }
  }
  return noites.size;
}

export interface ChamadosDoMes {
  /** Abertos no mês (em Brasília). */
  total: number;
  respondidos: number;
  /** Respondidos dentro do prazo de 1ª resposta da urgência (config/atendimento). */
  noPrazo: number;
  /** Média, em horas, do tempo até a 1ª resposta; null sem nenhum respondido. */
  tempoMedioH: number | null;
}

const HORA_MS = 3_600_000;
const mesEmBrasilia = (iso: string) => new Date(Date.parse(iso) - 3 * HORA_MS).toISOString().slice(0, 7);

/** Resumo do mês: os chamados de manutenção das casas do proprietário abertos no mês, com o prazo e o tempo de resposta. */
export function chamadosDoMes(ordens: readonly { priority: UrgenciaManutencao; status: string; openedAt: string; firstResponseAt?: string | null }[], mes: string): ChamadosDoMes {
  const doMes = ordens.filter((o) => mesEmBrasilia(o.openedAt) === mes);
  const respondidas = doMes.filter((o) => o.firstResponseAt);
  const noPrazo = respondidas.filter((o) => Date.parse(o.firstResponseAt!) <= prazoManutencao(o.priority, new Date(o.openedAt)).getTime()).length;
  const horas = respondidas.map((o) => (Date.parse(o.firstResponseAt!) - Date.parse(o.openedAt)) / HORA_MS);
  return {
    total: doMes.length,
    respondidos: respondidas.length,
    noPrazo,
    tempoMedioH: horas.length ? Math.round((horas.reduce((s, h) => s + h, 0) / horas.length) * 10) / 10 : null,
  };
}
