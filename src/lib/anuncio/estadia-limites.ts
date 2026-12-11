/*
  Estadia mínima de 30 dias e máxima de 180 (decisão do Daniel, 11/12): trava da plataforma. O campo da mínima não
  aceita menos de 30 e o da máxima não aceita mais de 180, no assistente, no editor e no servidor (createProperty /
  updateProperty). A contagem é em DIAS corridos, sem excepção para fevereiro: 30 dias são 30 dias em qualquer mês
  (a mesma regra de estadia-em-dias.ts, que já conta a estadia em dias exatos).
*/
import { DIAS_MAX_ESTADIA, DIAS_MIN_ESTADIA } from "../estadia-em-dias.ts";

export const ESTADIA_MIN_DIAS = DIAS_MIN_ESTADIA;
export const ESTADIA_MAX_DIAS = DIAS_MAX_ESTADIA;

/** O texto dos mockups (o assistente e o editor): os dois limites e a contagem em dias. */
export const TEXTO_LIMITES_ESTADIA = `A estadia vai de ${ESTADIA_MIN_DIAS} a ${ESTADIA_MAX_DIAS} dias, contados em dias corridos (fevereiro também: ${ESTADIA_MIN_DIAS} dias são ${ESTADIA_MIN_DIAS} dias).`;
export const ROTULO_MINIMA = `Estadia mínima (dias, de ${ESTADIA_MIN_DIAS} a ${ESTADIA_MAX_DIAS})`;
export const ROTULO_MAXIMA = `Estadia máxima (dias, até ${ESTADIA_MAX_DIAS})`;
export const ERRO_MINIMA_ABAIXO = `A estadia mínima é de ${ESTADIA_MIN_DIAS} dias. Escreva ${ESTADIA_MIN_DIAS} ou mais.`;
export const ERRO_MAXIMA_ACIMA = `A estadia máxima é de ${ESTADIA_MAX_DIAS} dias. Escreva ${ESTADIA_MAX_DIAS} ou menos.`;
export const ERRO_MINIMA_ACIMA = `A estadia mínima não passa de ${ESTADIA_MAX_DIAS} dias.`;
export const ERRO_MAXIMA_MENOR = "A duração máxima não pode ser menor que a mínima. Ajuste os prazos.";
export const ERRO_DIAS_INTEIROS = "Escreva a estadia em dias inteiros.";

/**
 * O erro dos prazos do anúncio, ou null. Mínima obrigatória, de 30 a 180; máxima opcional (vazia = sem máxima, até 180),
 * nunca acima de 180 nem abaixo da mínima. Dias inteiros.
 */
export function erroLimitesEstadia(minimo: unknown, maximo?: unknown): string | null {
  const min = Number(minimo);
  if (!Number.isFinite(min)) return ERRO_MINIMA_ABAIXO;
  if (!Number.isInteger(min)) return ERRO_DIAS_INTEIROS;
  if (min < ESTADIA_MIN_DIAS) return ERRO_MINIMA_ABAIXO;
  if (min > ESTADIA_MAX_DIAS) return ERRO_MINIMA_ACIMA;
  const vazio = maximo === undefined || maximo === null || String(maximo).trim() === "" || Number(maximo) === 0;
  if (vazio) return null;
  const max = Number(maximo);
  if (!Number.isFinite(max) || !Number.isInteger(max)) return ERRO_DIAS_INTEIROS;
  if (max > ESTADIA_MAX_DIAS) return ERRO_MAXIMA_ACIMA;
  if (max < min) return ERRO_MAXIMA_MENOR;
  return null;
}
