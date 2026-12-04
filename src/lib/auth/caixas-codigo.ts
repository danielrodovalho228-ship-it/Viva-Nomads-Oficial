import { TAMANHO_CODIGO } from "../seguranca/codigo-acesso.ts";

/**
 * E1311 — as caixas do código (condição 3 do coordenador). Por baixo há UM campo real; as caixas são só o desenho
 * do valor dele. A contagem vem de TAMANHO_CODIGO: mudar a constante muda as caixas, a nota e o nome do campo.
 */
export function caixasDoCodigo(codigo: string): string[] {
  return Array.from({ length: TAMANHO_CODIGO }, (_, i) => codigo[i] ?? "");
}

/** A caixa onde cai o próximo dígito; com o código cheio, a última. */
export function caixaAtiva(codigo: string): number {
  return Math.min(codigo.length, TAMANHO_CODIGO - 1);
}

/**
 * Os atributos do campo real: o preenchimento automático do código e o teclado numérico. O nome que o leitor de ecrã
 * lê (aria-label) vem da tela, escrito como no E1309: `Código de ${TAMANHO_CODIGO} dígitos`.
 */
export const ATRIBUTOS_CAMPO_CODIGO = {
  name: "codigo",
  inputMode: "numeric",
  autoComplete: "one-time-code",
  "data-testid": "campo-codigo",
} as const;
