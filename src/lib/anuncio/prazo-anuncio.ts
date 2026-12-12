/*
  E2408 — a trava dos 30 a 180 dias no ANÚNCIO (decisão do Daniel). PURO: o servidor (createProperty e updateProperty)
  recusa com esta regra, e o assistente e o editor só oferecem os cartões daqui.
  • Estadia mínima: inteiro de 30 a 180 dias.
  • Estadia máxima: vazia (null, 0) = sem limite escrito, dentro dos 180 da plataforma; escrita = inteiro de 30 a 180,
    nunca menor que a mínima.
*/
import { DIAS_MAX_ESTADIA, DIAS_MIN_ESTADIA } from "../estadia-em-dias.ts";

/** Os cartões do assistente e do editor (os mesmos nos dois). */
export const OPCOES_DURACAO_MINIMA = ["30", "60", "90", "180"] as const;
export const OPCOES_DURACAO_MAXIMA = ["90", "180"] as const;

export const MSG_PRAZO_MINIMO = `A estadia mínima tem de ficar entre ${DIAS_MIN_ESTADIA} e ${DIAS_MAX_ESTADIA} dias.`;
export const MSG_PRAZO_MAXIMO = `A estadia máxima tem de ficar entre ${DIAS_MIN_ESTADIA} e ${DIAS_MAX_ESTADIA} dias.`;
export const MSG_PRAZO_MAX_MENOR = "A duração máxima não pode ser menor que a mínima. Ajuste os prazos.";

const dentro = (d: number) => Number.isInteger(d) && d >= DIAS_MIN_ESTADIA && d <= DIAS_MAX_ESTADIA;

/** O erro do prazo do anúncio, ou null. */
export function erroPrazoDoAnuncio(minimo: unknown, maximo: unknown): string | null {
  const min = Number(minimo); // vazio: Number(null) e Number("") dão 0, Number(undefined) dá NaN; os três ficam fora
  if (!dentro(min)) return MSG_PRAZO_MINIMO;
  if (maximo == null || maximo === "" || Number(maximo) === 0) return null;
  const max = Number(maximo);
  if (!dentro(max)) return MSG_PRAZO_MAXIMO;
  if (max < min) return MSG_PRAZO_MAX_MENOR;
  return null;
}
