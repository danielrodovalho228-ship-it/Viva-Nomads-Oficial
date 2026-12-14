/*
  Mapa da transformação do modelo do dinheiro, passo 1 (docs/mapa-transformacao-modelo-do-dinheiro.md, secção 1): o
  cronograma da E641 (regras.ts) REAPROVEITADO como o plano das parcelas com a divisão na origem — em cada parcela, a parte
  da Viva (a taxa da parcela, a mesma do cronograma) e a do proprietário (o resto). PURO: não cobra, não chama o Asaas, não
  grava. Atrás de DIVISAO_NA_ORIGEM_ATIVA (desligada: devolve null). Nenhuma tela o usa ainda: entra com o CNPJ (a conta da
  Viva e as subcontas) e os pareceres.
*/
import { DIVISAO_NA_ORIGEM_ATIVA } from "../flags.ts";
import { cronogramaMensal, type Parcela } from "./regras.ts";

export interface ParcelaComDivisao extends Omit<Parcela, "taxaViva"> {
  /** A parte da Viva: a taxa da parcela do cronograma. */
  parteViva: number;
  /** A parte do proprietário: o valor da parcela menos a da Viva, ao centavo. */
  parteProprietario: number;
}

const centavos = (n: number) => Math.round(Number(n) * 100);

/**
 * Resposta 4 do Gerente ao #4728: o plano vale para TODAS as estadias da Viva, de 30 a 180 dias, como a forma de
 * pagamento do dono (E647). O padrão da E641 (91 dias) não muda para o resto do cronograma.
 */
export const MIN_DIAS_DO_PLANO = 30;

export function parcelasComDivisaoNaOrigem(
  f: Parameters<typeof cronogramaMensal>[0],
  opcoes: Parameters<typeof cronogramaMensal>[1] = { minDias: MIN_DIAS_DO_PLANO },
  ativa: boolean = DIVISAO_NA_ORIGEM_ATIVA,
): { ok: true; dias: number; parcelas: ParcelaComDivisao[] } | { ok: false; motivo: string } | null {
  if (!ativa) return null;
  const c = cronogramaMensal(f, { minDias: MIN_DIAS_DO_PLANO, ...opcoes });
  if (!c.ok) return c;
  const parcelas = c.parcelas.map(({ taxaViva, ...p }) => ({
    ...p,
    parteViva: taxaViva,
    parteProprietario: (centavos(p.valor) - centavos(taxaViva)) / 100,
  }));
  return { ok: true, dias: c.dias, parcelas };
}
