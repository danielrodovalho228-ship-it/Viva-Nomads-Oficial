/*
  E1425, fatia 1 — o cartão do dinheiro do Painel do proprietário (a nova forma do Início do dono). PURO.
   • "Total contratado": a soma CONGELADA de cada contrato, como foi assinado. Com proposta acordada, o total do contrato
     que as partes aceitaram (versão atual); sem proposta, o aluguel dos blocos assinados + (outros custos + limpeza do
     pacote, congelados no contrato na 1ª assinatura) × meses da estadia. Nunca lido do imóvel de hoje.
   • "Taxa da Viva": a soma das cobranças REAIS da taxa de cada mês (cobranca_mensal_parcelas.taxa_viva). Nunca
     recalculada. Contrato sem cobrança lançada não vira "R$ 0": a taxa dele é desconhecida.
   • "Fica para você": a diferença, só quando a taxa de TODOS os contratos está lançada.
  Entram os contratos em vigor ou a começar (status "ativo"), assinados pelas duas partes.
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
  /** A proposta acordada (versão atual) quando o contrato nasceu de uma; null sem proposta. */
  proposta: { totalContrato: number } | null;
  /** contratos.pets_regras_congeladas: o que a 1ª assinatura congelou (outrosCustosMes, limpezaEstadia.valorMes). */
  congeladas: unknown;
  /** As cobranças reais da taxa, uma por mês (cobranca_mensal_parcelas.taxa_viva). Vazio = nenhuma lançada. */
  taxasCobradas: number[];
}

export type CartaoDoDinheiro =
  | { estado: "vazio" }
  | { estado: "sem_leitura" }
  | { estado: "pronto"; total: number; taxa: number | null; fica: number | null; contratos: number; semCobranca: number };

const c2 = (n: number) => Math.round((Number(n) || 0) * 100) / 100;
const positivo = (v: unknown) => (Number.isFinite(Number(v)) && Number(v) > 0 ? Number(v) : 0);

/** Blocos que não chegaram a ser assinados (renovação à espera de aceite ou recusada) não entram. */
const BLOCOS_NAO_ASSINADOS = new Set(["pendente_aceite", "nao_aceito"]);

/** As parcelas do mês congeladas no contrato: outros custos + o pacote de limpeza. */
export function extrasMesCongelados(congeladas: unknown): number {
  if (!congeladas || typeof congeladas !== "object") return 0;
  const c = congeladas as { outrosCustosMes?: unknown; limpezaEstadia?: { valorMes?: unknown } | null };
  return positivo(c.outrosCustosMes) + positivo(c.limpezaEstadia?.valorMes);
}

export function entraNoCartao(c: Pick<ContratoParaDinheiro, "status" | "assinadoPelasDuas">): boolean {
  return c.status === "ativo" && c.assinadoPelasDuas;
}

export function totalContratadoDoContrato(c: ContratoParaDinheiro): number {
  // Com proposta acordada, o total que as partes aceitaram, tal e qual (já inclui as contas e a limpeza).
  if (c.proposta && positivo(c.proposta.totalContrato) > 0) return c2(c.proposta.totalContrato);
  const blocos = c.blocos.filter((b) => !BLOCOS_NAO_ASSINADOS.has(String(b.status ?? "")));
  const aluguel = c2(blocos.reduce((s, b) => s + positivo(b.valor), 0));
  const contas = contasDoContrato({
    aluguelDosBlocos: aluguel,
    limpezaPreparacao: 0,
    extrasMesCongelados: extrasMesCongelados(c.congeladas),
    fatorDaEstadia: blocos.reduce((s, b) => s + fatorDoBloco(b, c.prazoTotalDias), 0),
  });
  return c2(aluguel + contas);
}

export function cartaoDoDinheiro(contratos: readonly ContratoParaDinheiro[]): CartaoDoDinheiro {
  const entram = contratos.filter(entraNoCartao);
  if (entram.length === 0) return { estado: "vazio" };
  const total = c2(entram.reduce((s, c) => s + totalContratadoDoContrato(c), 0));
  const lancados = entram.filter((c) => c.taxasCobradas.length > 0);
  const semCobranca = entram.length - lancados.length;
  const taxa = lancados.length ? c2(lancados.reduce((s, c) => s + c.taxasCobradas.reduce((t, x) => t + (Number(x) || 0), 0), 0)) : null;
  const fica = semCobranca === 0 && taxa !== null ? c2(total - taxa) : null;
  return { estado: "pronto", total, taxa, fica, contratos: entram.length, semCobranca };
}
