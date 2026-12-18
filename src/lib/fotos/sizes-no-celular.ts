/*
  Frente de desempenho, parte 3 (§28 do coordenador, 17/12): fotos com o `sizes` certo por superfície.

  O `sizes` diz ao navegador a largura que a foto vai ocupar; a densidade 2 do celular, ele pede o menor tamanho do Next
  que cobre o dobro. Um `100vw` numa foto que ocupa a tela MENOS as margens (ou `50vw` num cartão de duas colunas com
  espaçamento) faz pedir o tamanho de cima: 828 em vez de 750, 640 em vez de 384. Aqui ficam as cláusulas do CELULAR
  (abaixo do sm), escritas como a largura medida de cada superfície no laboratório (360, 390 e 414 px, 17/12). As
  cláusulas do computador não mudam. Travas: sizes-no-celular.test.ts. PURO (node --test).
*/

/** A largura que a foto ocupa no celular, por superfície (a régua: medidas a 360, 390 e 414 px). */
export const NO_CELULAR = {
  /** Foto a toda a largura do conteúdo, com 20 px de margem de cada lado (blocos da home, preços, "Seja avaliador"). */
  larguraToda40: "calc(100vw - 40px)",
  /** Foto a toda a largura de um cartão nas páginas institucionais (21 px de cada lado: margem e borda). */
  larguraToda42: "calc(100vw - 42px)",
  /** O carrossel das personas da home: o cartão deixa ver o seguinte. */
  carrosselPersonas: "calc(100vw - 90px)",
  /** A foto da porta de entrada (/auth) no celular. */
  portaDoAuth: "calc(100vw - 58px)",
  /** Os grupos das Ferramentas do painel. */
  ferramentas: "calc(100vw - 32px)",
  /** Os atalhos de categoria da home (duas colunas). */
  atalhoDaHome: "calc(50vw - 28px)",
  /** Os cartões de categoria do formulário "Quero ser parceiro" (duas colunas). */
  categoriaDeParceiro: "calc(50vw - 55px)",
  /** O par Evite × Assim do guia de fotos (/guia-fotos): a coluna toda, menos 16 px de margem e 2 px de borda de cada lado. */
  guiaFotos: "calc(100vw - 36px)",
} as const;

/** A largura do CARTÃO do anúncio no celular, por superfície: a lista da busca, as grades de uma e de duas colunas. */
export const CARTAO_NO_CELULAR = {
  listaDaBusca: "calc(100vw - 58px)",
  umaColuna: "calc(100vw - 66px)",
  duasColunas: "calc(50vw - 52px)",
} as const;

export type CartaoNoCelular = (typeof CARTAO_NO_CELULAR)[keyof typeof CARTAO_NO_CELULAR];

const corpo = (calc: string) => calc.replace(/^calc\((.*)\)$/, "$1");

/**
 * Os `sizes` das fotos do mosaico do cartão (grid de 3 colunas com 4 px de espaço): a inteira ocupa o cartão; a grande,
 * 2 colunas e 1 espaço; a pequena, 1 coluna. No celular, a partir da largura do cartão da superfície; no computador, as
 * frações de sempre.
 */
export function sizesDoMosaico(cartao: CartaoNoCelular): { unica: string; grande: string; pequena: string } {
  const c = corpo(cartao);
  return {
    unica: `(max-width: 640px) calc(${c}), (max-width: 1024px) 50vw, 30vw`,
    grande: `(max-width: 640px) calc((${c} - 8px) * 2 / 3 + 4px), (max-width: 1024px) 33vw, 20vw`,
    pequena: `(max-width: 640px) calc((${c} - 8px) / 3), (max-width: 1024px) 17vw, 10vw`,
  };
}
