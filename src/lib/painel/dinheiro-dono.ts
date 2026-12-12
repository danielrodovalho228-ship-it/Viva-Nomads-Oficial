/*
  E1425, fatia 1 — o cartão do dinheiro do Painel do proprietário (a nova forma do Início do dono). PURO.
  O cartão é do MÊS corrente (decisões do coordenador, 12/12):
   • "Total contratado": o contratado no mês, contrato a contrato, pelo PERÍODO COMBINADO (bloco firme) que cobre cada
     noite do mês — o contrato original ou a renovação aceite. Valor do mês do bloco = aluguel do bloco ÷ meses do
     bloco + outros custos e limpeza do pacote do mês (congelados no contrato, ou da proposta acordada). Mês coberto em
     parte (começa, termina ou foi encerrado a meio) conta as suas noites: valor do mês × noites ÷ dias do mês.
     A limpeza de preparo é ÚNICA e fica FORA. Nunca lido do imóvel de hoje.
   • "Taxa da Viva": cobranças REAIS. Taxa mensal: as parcelas que vencem no mês (cobranca_mensal_parcelas.taxa_viva).
     Taxa única do fechamento: a parte do mês (valor cobrado × noites do contrato no mês ÷ noites do contrato) — só
     quando o valor cobrado está gravado; até lá a taxa desse contrato é desconhecida, nunca "R$ 0" nem recalculada.
   • "Fica para você": a diferença, só quando a taxa de todos os contratos do mês é conhecida.
  Entram os contratos assinados pelas duas partes com noites no mês: em vigor, a começar ou já encerrados (com o
  rateio). Cancelados ficam fora. O histórico é do relatório anual.
  A Viva não toca no dinheiro do aluguel: nada aqui diz que algum valor chegou ao dono.
  Roda: node --test src/lib/painel/e1425-dinheiro-dono.test.ts
*/
import { contasDoContrato, fatorDoBloco } from "../pagamento-componentes.ts";

export const ROTULOS_DINHEIRO = { total: "Total contratado", taxa: "Taxa da Viva", fica: "Fica para você" } as const;

export interface BlocoParaDinheiro {
  meses: number;
  inicio: string | null;
  fim: string | null;
  valor: number;
  status: string | null;
}

export interface ContratoParaDinheiro {
  id: string;
  status: string;
  assinadoPelasDuas: boolean;
  prazoTotalDias: number;
  blocos: BlocoParaDinheiro[];
  /** A proposta acordada (versão atual): o total aceite e a limpeza de preparo dentro dele; null sem proposta. */
  proposta: { totalContrato: number; limpezaUnica?: number } | null;
  /** contratos.pets_regras_congeladas: o que a 1ª assinatura congelou (outrosCustosMes, limpezaEstadia.valorMes). */
  congeladas: unknown;
  /** contratos.encerrado_em: o contrato fechado antes do fim dos blocos conta as noites até a véspera deste dia. */
  encerradoEm?: string | null;
  /** As cobranças reais da taxa mensal, uma por parcela (cobranca_mensal_parcelas). Vazio = sem taxa mensal. */
  parcelasTaxa: { venceEm: string; taxa: number }[];
  /** O valor gravado da cobrança única da taxa (fechamento); null = ainda não gravado. */
  taxaFechamento: number | null;
}

export type CartaoDoDinheiro =
  | { estado: "vazio" }
  | { estado: "sem_leitura" }
  | { estado: "pronto"; mes: string; total: number; taxa: number | null; fica: number | null; contratos: number; semCobranca: number };

const c2 = (n: number) => Math.round((Number(n) || 0) * 100) / 100;
const positivo = (v: unknown) => (Number.isFinite(Number(v)) && Number(v) > 0 ? Number(v) : 0);
const DATA = /^\d{4}-\d{2}-\d{2}$/;
const MS_DIA = 86_400_000;
const utc = (d: string) => Date.parse(`${d}T00:00:00Z`);
const somarDias = (d: string, n: number) => new Date(utc(d) + n * MS_DIA).toISOString().slice(0, 10);
const noites = (de: string, ate: string) => (ate < de ? 0 : Math.round((utc(ate) - utc(de)) / MS_DIA) + 1);

/** Blocos que não chegaram a ser assinados (renovação à espera de aceite ou recusada) não entram. */
const BLOCOS_NAO_ASSINADOS = new Set(["pendente_aceite", "nao_aceito"]);
/** Contratos que correram (em vigor, a começar ou já encerrados). Cancelado fica fora. */
const STATUS_QUE_CONTAM = new Set(["ativo", "encerrado_sem_renovacao", "concluido", "encerrado_em_acerto"]);

/** As parcelas do mês congeladas no contrato: outros custos + o pacote de limpeza. */
export function extrasMesCongelados(congeladas: unknown): number {
  if (!congeladas || typeof congeladas !== "object") return 0;
  const c = congeladas as { outrosCustosMes?: unknown; limpezaEstadia?: { valorMes?: unknown } | null };
  return positivo(c.outrosCustosMes) + positivo(c.limpezaEstadia?.valorMes);
}

export function entraNoCartao(c: Pick<ContratoParaDinheiro, "status" | "assinadoPelasDuas">): boolean {
  return STATUS_QUE_CONTAM.has(c.status) && c.assinadoPelasDuas;
}

const blocosFirmes = (c: ContratoParaDinheiro) => c.blocos.filter((b) => !BLOCOS_NAO_ASSINADOS.has(String(b.status ?? "")));

/** O total da estadia, SEM a limpeza de preparo (única). Com proposta: o total aceite menos o preparo. */
export function totalContratadoDoContrato(c: ContratoParaDinheiro): number {
  if (c.proposta && positivo(c.proposta.totalContrato) > 0) return c2(positivo(c.proposta.totalContrato) - positivo(c.proposta.limpezaUnica));
  const blocos = blocosFirmes(c);
  const aluguel = c2(blocos.reduce((s, b) => s + positivo(b.valor), 0));
  const contas = contasDoContrato({
    aluguelDosBlocos: aluguel,
    limpezaPreparacao: 0,
    extrasMesCongelados: extrasMesCongelados(c.congeladas),
    fatorDaEstadia: blocos.reduce((s, b) => s + fatorDoBloco(b, c.prazoTotalDias), 0),
  });
  return c2(aluguel + contas);
}

/** Outros custos + limpeza do pacote de UM mês: o que o total da estadia tem além do aluguel, por mês da estadia. */
function extrasDoMes(c: ContratoParaDinheiro): number {
  const blocos = blocosFirmes(c);
  const fator = blocos.reduce((s, b) => s + fatorDoBloco(b, c.prazoTotalDias), 0);
  const aluguel = blocos.reduce((s, b) => s + positivo(b.valor), 0);
  return Math.max(0, totalContratadoDoContrato(c) - aluguel) / fator;
}

/** A última noite que conta: o fim do bloco ou, se o contrato foi encerrado antes, a véspera do encerramento. */
function ultimaNoite(fim: string, encerradoEm: string | null | undefined): string {
  const dia = String(encerradoEm ?? "").slice(0, 10);
  if (!DATA.test(dia)) return fim;
  const vespera = somarDias(dia, -1);
  return vespera < fim ? vespera : fim;
}

/** Primeiro e último dia do mês "AAAA-MM". */
function limitesDoMes(mes: string): { de: string; ate: string; dias: number } {
  const [a, m] = mes.split("-").map(Number);
  const dias = new Date(Date.UTC(a, m, 0)).getUTCDate();
  return { de: `${mes}-01`, ate: `${mes}-${String(dias).padStart(2, "0")}`, dias };
}

/** Noites do bloco (cortado no encerramento) dentro de [de, ate]. */
function noitesNoIntervalo(b: BlocoParaDinheiro, encerradoEm: string | null | undefined, de: string, ate: string): number {
  if (!b.inicio || !b.fim || !DATA.test(b.inicio) || !DATA.test(b.fim)) return 0;
  const fim = ultimaNoite(b.fim, encerradoEm);
  return noites(b.inicio > de ? b.inicio : de, fim < ate ? fim : ate);
}

/** Noites do contrato no mês (todas as que contam, pelos blocos firmes). */
export function noitesNoMes(c: ContratoParaDinheiro, mes: string): number {
  const { de, ate } = limitesDoMes(mes);
  return blocosFirmes(c).reduce((s, b) => s + noitesNoIntervalo(b, c.encerradoEm, de, ate), 0);
}

/** O contratado no mês: cada bloco que cobre noites do mês, pelo valor do mês dele, rateado pelas noites. */
export function contratadoNoMes(c: ContratoParaDinheiro, mes: string): number {
  const { de, ate, dias } = limitesDoMes(mes);
  const extras = extrasDoMes(c);
  const total = blocosFirmes(c).reduce((s, b) => {
    const n = noitesNoIntervalo(b, c.encerradoEm, de, ate);
    if (n === 0) return s;
    const valorMes = positivo(b.valor) / fatorDoBloco(b, c.prazoTotalDias) + extras;
    return s + (valorMes * n) / dias;
  }, 0);
  return c2(total);
}

/** A taxa do contrato no mês, só de cobranças reais; null quando a cobrança única ainda não tem o valor gravado. */
export function taxaNoMes(c: ContratoParaDinheiro, mes: string): number | null {
  if (c.parcelasTaxa.length > 0) return c2(c.parcelasTaxa.filter((p) => p.venceEm.slice(0, 7) === mes).reduce((s, p) => s + (Number(p.taxa) || 0), 0));
  if (c.taxaFechamento == null || !Number.isFinite(Number(c.taxaFechamento))) return null;
  const totais = blocosFirmes(c).reduce((s, b) => s + noitesNoIntervalo(b, c.encerradoEm, "0000-01-01", "9999-12-31"), 0);
  if (totais === 0) return null;
  return c2((Number(c.taxaFechamento) * noitesNoMes(c, mes)) / totais);
}

export function cartaoDoDinheiro(contratos: readonly ContratoParaDinheiro[], mes: string): CartaoDoDinheiro {
  const entram = contratos.filter((c) => entraNoCartao(c) && noitesNoMes(c, mes) > 0);
  if (entram.length === 0) return { estado: "vazio" };
  const total = c2(entram.reduce((s, c) => s + contratadoNoMes(c, mes), 0));
  const taxas = entram.map((c) => taxaNoMes(c, mes));
  const conhecidas = taxas.filter((t): t is number => t !== null);
  const semCobranca = taxas.length - conhecidas.length;
  const taxa = conhecidas.length ? c2(conhecidas.reduce((s, t) => s + t, 0)) : null;
  const fica = semCobranca === 0 && taxa !== null ? c2(total - taxa) : null;
  return { estado: "pronto", mes, total, taxa, fica, contratos: entram.length, semCobranca };
}
