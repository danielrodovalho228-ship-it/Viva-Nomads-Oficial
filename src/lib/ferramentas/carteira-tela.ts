/*
  E1471 F6+, tela 12 do mockup aprovado (Análise da carteira) — PURO. A cabeça da tela sai dos itens da carteira (a
  mesma regra de indicadoresCarteira) e dos aluguéis registrados nos contratos das casas ATIVAS (a mesma regra dos 6
  meses de Ganhos, seisMesesDeGanhos). Leitura falhada dos pagamentos: null, e a tela mostra "—", nunca "R$ 0".
*/
import { indicadoresCarteira, type ItemCarteira } from "../carteira-dono.ts";
import { formatBRL } from "../utils.ts";
import { seisMesesDeGanhos, type ContratoParaGanhos, type MesDoGrafico } from "./dia-a-dia.ts";

export const SEM_LEITURA_CARTEIRA = "—";
export const NOTA_FONTE_CARTEIRA = "Só casas ativas contam. Números da sua conta, nunca de contas de teste nem da equipe.";
export const NOTA_RENOVACAO_CARTEIRA = "A renovação aparece aqui e no sino, com tempo de negociar.";

export function subtituloDaCarteira(nCasas: number): string {
  if (nCasas === 1) return "A sua casa: ocupação, receita e vencimentos, num sítio só.";
  return `As suas ${nCasas} casas juntas: ocupação, receita e vencimentos, num sítio só.`;
}

/** Dias até a SAÍDA (o dia seguinte à última noite), como a tabela e os vencimentos já mostram. */
const diasAteSaida = (i: ItemCarteira): number => (i.diasAteFim ?? 0) + 1;
const textoDias = (n: number): string => (n === 1 ? "1 dia" : `${n} dias`);

/** Os 6 meses só das casas ativas da carteira. null quando os pagamentos não foram lidos. */
export function seisMesesDaCarteira(
  contratos: readonly (ContratoParaGanhos & { propertyId: string })[] | null,
  itens: readonly ItemCarteira[],
  hojeISO: string,
): MesDoGrafico[] | null {
  if (!contratos) return null;
  const ativas = new Set(itens.map((i) => i.propertyId));
  return seisMesesDeGanhos(contratos.filter((c) => ativas.has(c.propertyId)), hojeISO);
}

export interface NumeroDaCabeca {
  chave: "receita-mes" | "ocupacao" | "ativos" | "proximo";
  rotulo: string;
  valor: string;
  dica?: string;
}

export function cabecaDaCarteira(itens: ItemCarteira[], seisMeses: readonly MesDoGrafico[] | null): NumeroDaCabeca[] {
  const m = indicadoresCarteira(itens);
  const atual = seisMeses?.[seisMeses.length - 1];
  const proximo = [...m.vence30, ...m.vence60, ...m.vence90][0] ?? itens
    .filter((i) => i.situacao !== "vago" && i.diasAteFim != null && i.diasAteFim >= 0)
    .sort((a, b) => (a.diasAteFim ?? 0) - (b.diasAteFim ?? 0))[0];
  return [
    { chave: "receita-mes", rotulo: "Receita do mês", valor: atual ? formatBRL(atual.valor) : SEM_LEITURA_CARTEIRA },
    { chave: "ocupacao", rotulo: "Ocupação", valor: `${m.ocupacaoPct}%`, dica: `${m.ocupados} de ${m.ativos} ocupados` },
    { chave: "ativos", rotulo: "Casas ativas", valor: String(m.ativos) },
    {
      chave: "proximo",
      rotulo: "Próximo vencimento",
      valor: proximo ? `${proximo.bairro || proximo.titulo}, ${textoDias(diasAteSaida(proximo))}` : "Nenhum",
    },
  ];
}

export interface VencimentoAChegar {
  propertyId: string;
  titulo: string;
  contrato: string | null;
  contratoId: string | null;
  dias: string;
  tom: "urgente" | "atencao" | "calmo";
}

/** Os contratos que terminam nos próximos 90 dias (as faixas de indicadoresCarteira), do mais perto ao mais longe. */
export function vencimentosAChegar(itens: ItemCarteira[]): VencimentoAChegar[] {
  const m = indicadoresCarteira(itens);
  const linha = (tom: VencimentoAChegar["tom"]) => (i: ItemCarteira): VencimentoAChegar => ({
    propertyId: i.propertyId,
    titulo: i.titulo,
    contrato: i.contratoNumero,
    contratoId: i.contratoId,
    dias: textoDias(diasAteSaida(i)),
    tom,
  });
  return [...m.vence30.map(linha("urgente")), ...m.vence60.map(linha("atencao")), ...m.vence90.map(linha("calmo"))];
}
