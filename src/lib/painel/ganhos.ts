/*
  E1467, fatia 3 (painéis da área logada, desenho aprovado em 12/12/2026): Ganhos lê os valores do aceite. O valor
  mensal é o do contrato (o fecho grava o aluguel aceite: a versão aceite da proposta ou a cópia do anúncio no aceite,
  ORDEM-2403); a taxa de serviço é a gravada no contrato, pela regra do dia do aceite. Puro: sem React, sem banco.
   - O desenho mostra a taxa como um desconto MENSAL ("Você recebe R$ 3.690"). A taxa da casa é uma só por contrato,
     sobre o valor mensal × meses (rotuloTaxaServico): a tela diz essa, sem inventar o desconto mensal (relatado no PR).
*/
import { brlTaxa, MOMENTO_DA_TAXA_PUBLICO, pctTexto } from "../cobranca/regra.ts";

const MESES = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];

/** O mês corrente (de hoje em Brasília, AAAA-MM-DD), como o título do cartão do mês. */
export function mesDeGanhos(hojeISO: string): string {
  const m = Number(hojeISO.slice(5, 7));
  return m >= 1 && m <= 12 ? MESES[m - 1] : "";
}

export const SUBTITULO_GANHOS = "O dinheiro dos seus contratos, com os valores do aceite.";

/**
 * A taxa do contrato, gravada no aceite, com o momento público da cobrança (MOMENTO_DA_TAXA_PUBLICO): "Taxa de serviço do
 * contrato: R$ 1.536 (12% sobre o valor mensal × meses), cobrada uma vez no fechamento do contrato e uma vez em cada renovação."
 */
export function linhaDaTaxa(taxa: { valor: number; percentual: number } | null | undefined): string | null {
  if (!taxa || !(taxa.valor > 0) || !(taxa.percentual > 0)) return null;
  return `Taxa de serviço do contrato: ${brlTaxa(taxa.valor)} (${pctTexto(taxa.percentual)} sobre o valor mensal × meses), ${MOMENTO_DA_TAXA_PUBLICO}.`;
}
