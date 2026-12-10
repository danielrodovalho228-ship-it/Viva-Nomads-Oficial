/**
 * Porta de entrada (/auth) — acabamento visual alinhado aos mockups aprovados (23/10). Só aparência: nenhum fluxo,
 * campo ou texto muda aqui.
 */

import type { ProvedorSocial } from "./provedores-sociais";

/**
 * Estados do botão primário na porta: o padrão do <Button> apaga o desabilitado com opacity-50, e o verde da marca
 * vira um sálvia pálido e lavado. Aqui cada estado fica na família do verde da casa:
 * - habilitado: o verde profundo da marca (o mesmo da tela de intenção);
 * - esperando (desabilitado até o campo ficar pronto): o mesmo verde a 75%, texto branco — mais leve, mas a mesma marca;
 * - carregando (`aria-busy`): o verde cheio, com o indicador girando — a ação está andando, não fraca.
 */
export const PRIMARIO_PORTA =
  "disabled:opacity-100 disabled:bg-forest/75 disabled:text-white aria-busy:disabled:bg-forest aria-busy:cursor-progress";

/**
 * Véu da foto lateral: em vez de um véu escuro por cima de tudo (que apagava o interior quente e claro da foto), o
 * escuro fica só atrás do texto — uma pílula no logo e um cartão no título e na frase, que ficam brancos e legíveis.
 * Sem degradê (Prompt 45): fundo liso translúcido.
 */
export const VEU_TOPO_PORTA = "inline-flex rounded-full bg-night/55 px-4 py-2";
export const VEU_BASE_PORTA = "max-w-md rounded-xl bg-night/65 p-6";

/** Lado do formulário: fundo clean (E166; antes, areia) com o formulário num cartão branco, em vez do branco vazio. */
export const FUNDO_FORMULARIO_PORTA = "bg-surface-2";
export const CARTAO_FORMULARIO_PORTA = "rounded-xl border border-line bg-white p-3 sm:p-8 lg:rounded-none lg:border-0 lg:p-0";
/** ORDEM-DUET-1796 (V1-M2): no computador, duas metades — o formulário centrado sobre branco liso, sem cartão nem borda. */
export const FUNDO_FORMULARIO_PORTA_COMPUTADOR = "lg:bg-white";

/**
 * E1383 (Daniel, 10/12): abaixo do lg, a família de entrada deixava de centrar na vertical e ancora em cima, como o
 * mockup aprovado do código (MOCKUP-E1311-login-02-codigo-mobile). O vão de cima é o acolchoamento + no máximo a sobra
 * que leva o logo a LOGO_TOPO_ENTRADA; o resto da folga vai para baixo (ESPACO_BASE_ENTRADA). Sem folga (o passo do
 * e-mail que enche a tela, E1314), os dois vãos ficam em 0 e nada muda. No computador (lg), os vãos somem e a coluna
 * volta a centrar.
 */
export const LOGO_TOPO_ENTRADA = 56;
/** /auth: py-2 (8 px) abaixo do sm → até +48; sm:p-12 (48 px) do sm ao lg → até +8. */
export const ESPACO_TOPO_PORTA = "max-h-12 grow sm:max-h-2 lg:hidden";
/** /auth/reset e /auth/pronto: p-6 (24 px) → até +32. */
export const ESPACO_TOPO_TELA_SIMPLES = "max-h-8 grow lg:hidden";
export const ESPACO_BASE_ENTRADA = "grow lg:hidden";

/**
 * E1311 (ORDEM-DUET-1775/1787) — a foto da porta: a sala do acervo, sem pessoas (public/media/README.md: "interior amplo
 * sem pessoas"). No computador, a metade esquerda; no telemóvel, um cartão arredondado só no passo do e-mail.
 */
export const FOTO_DA_PORTA = {
  src: "/media/banner-simulador.webp",
  alt: "Sala ampla com sofás e paredes de madeira, em um imóvel mobiliado e tranquilo",
} as const;

/**
 * E1314 (ORDEM-DUET-1814/1828/1833) — a foto do cartão do telemóvel, no passo do e-mail. A altura cede ao que sobra da
 * janela e a foto só aparece se sobrar o bastante para mostrar o quarto (FOTO_MIN_ALTURA: sofás, chão e o vaso).
 * O que sobra depende dos botões sociais DE FACTO desenhados (a mesma lista que o BlocoSocial desenha — sem botões no
 * aplicativo nem antes de saber se é o aplicativo), não do que as flags prometem: cada botão, a dica do Google e o "ou"
 * ocupam altura. RESERVA_FOTO_CELULAR é o resto do passo do e-mail, medido a 390 px, mais a margem da foto e uma folga.
 * As classes são literais (o Tailwind só gera o que lê na fonte).
 */
export type ComboSocial = "nenhum" | "google" | "apple" | "google+apple";

export const FOTO_MIN_ALTURA = 152;

/** px reservados para o resto do passo do e-mail (medido a 390 px: 465, 593, 553 e 657; + 8 da margem + 7 de folga). */
export const RESERVA_FOTO_CELULAR: Record<ComboSocial, number> = { nenhum: 480, google: 608, apple: 568, "google+apple": 672 };

const TETO_E_LIMIAR: Record<ComboSocial, string> = {
  nenhum: "max-h-[max(0px,calc(100svh-30rem))] max-lg:[@media(min-height:632px)]:block",
  google: "max-h-[max(0px,calc(100svh-38rem))] max-lg:[@media(min-height:760px)]:block",
  apple: "max-h-[max(0px,calc(100svh-35.5rem))] max-lg:[@media(min-height:720px)]:block",
  "google+apple": "max-h-[max(0px,calc(100svh-42rem))] max-lg:[@media(min-height:824px)]:block",
};

export function comboSocial(sociais: readonly ProvedorSocial[]): ComboSocial {
  const g = sociais.includes("google");
  const a = sociais.includes("apple");
  return g && a ? "google+apple" : g ? "google" : a ? "apple" : "nenhum";
}

export function classeFotoCelular(sociais: readonly ProvedorSocial[]): string {
  return `mb-2 hidden aspect-[16/10] w-full overflow-hidden rounded-xl lg:hidden ${TETO_E_LIMIAR[comboSocial(sociais)]}`;
}
