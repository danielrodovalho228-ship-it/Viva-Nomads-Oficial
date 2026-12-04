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
 * ORDEM-DUET-1796 (V1-D2): os três estados de cada caixa — vazia (borda clara, fundo branco), cheia (borda e fundo da
 * marca, com o dígito) e ativa (onde cai o próximo dígito). Sem foco, só a cheia se distingue: a ativa e a vazia são
 * iguais. A ativa ganha a borda e o anel verdes com o foco no campo, que é o estado normal do passo do código
 * (ORDEM-DUET-1807).
 */
export type EstadoDaCaixa = "vazia" | "ativa" | "cheia";
export function estadoDaCaixa(codigo: string, i: number): EstadoDaCaixa {
  if (codigo[i]) return "cheia";
  return i === caixaAtiva(codigo) ? "ativa" : "vazia";
}
export const CLASSE_DA_CAIXA: Record<EstadoDaCaixa, string> = {
  vazia: "border-sage-200 bg-white",
  ativa: "border-sage-200 bg-white group-focus-within:border-2 group-focus-within:border-forest group-focus-within:ring-2 group-focus-within:ring-sage-200",
  cheia: "border-forest bg-sage-100",
};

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
