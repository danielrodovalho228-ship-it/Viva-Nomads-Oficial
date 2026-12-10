import { REGRA_CAUCAO } from "../../../src/lib/caucao-regra.ts";

/** Termos que não entram em /precos (t185, item 4). */
export const TERMOS_PROIBIDOS_PRECOS = /inquilin|loca[çc][ãa]o|aluguel|comiss[ãa]o/i;

/**
 * Vocabulário de /precos (t185, item 4), com a exceção nomeada do E1380 (decisão do coordenador, 10/12, saída A):
 * a frase da caução — lida de REGRA_CAUCAO, nunca de uma cópia escrita no teste — pode aparecer UMA vez, porque pela
 * Lei do Inquilinato a caução calcula-se sobre o aluguel. Uma segunda ocorrência, mesmo da mesma frase, reprova; e
 * qualquer outro termo proibido no resto da página também.
 * Devolve a lista de problemas (vazia = conforme).
 */
export function problemasDeVocabularioPrecos(texto: string): string[] {
  const problemas: string[] = [];
  const vezes = texto.split(REGRA_CAUCAO).length - 1;
  if (vezes > 1) problemas.push(`a frase da caução aparece ${vezes} vezes (a exceção do E1380 vale uma vez)`);
  // Só a primeira ocorrência sai do texto conferido; uma segunda fica e é apanhada como termo proibido.
  const resto = texto.replace(REGRA_CAUCAO, "");
  const achado = TERMOS_PROIBIDOS_PRECOS.exec(resto);
  if (achado) {
    const i = achado.index;
    problemas.push(`termo proibido "${achado[0]}": …${resto.slice(Math.max(0, i - 40), i + 40)}…`);
  }
  return problemas;
}
