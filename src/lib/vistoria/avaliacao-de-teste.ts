/*
  A4 (ranking do embaraço; coordenador 03/12): a página pública de credenciamento mostra como é a avaliação de teste e o
  que o laudo traz, antes do login. PURO. Textos aprovados pelo coordenador (04/12), com os quatro acertos dele: dois
  títulos, três passos, "você fica ativo" e "o próximo passo do proprietário".
  Nada inventado:
    • os passos seguem o processo do código — depois da aprovação do pedido, a avaliação de teste num imóvel de teste
      marcado pela Viva (E30, adminCriarAvaliacaoTeste), a avaliação pelo checklist e o laudo, a revisão e a passagem a
      ativo (E690: laudo de teste aprovado, nada aberto e a identidade verificada);
    • cada linha do laudo aponta para o quadro ou a secção do MODELO real (conteudoLaudo, laudo-documento.ts) — a trava
      a4-avaliacao-de-teste.test.ts confere-o.
  Sem exemplo de laudo: não há exemplo aprovado para divulgação. Sem valores nem preços.
*/
import { ROTULO_RESULTADO } from "./laudo.ts";

export const TITULO_AVALIACAO_TESTE = "Como é a avaliação de teste";

export const PASSOS_AVALIACAO_TESTE = [
  "Depois da aprovação, a Viva marca a sua avaliação de teste num imóvel de teste.",
  "Você faz a avaliação pelo checklist da Viva e emite o laudo pelo modelo da Viva, como numa avaliação real.",
  "A Viva revisa a avaliação. Depois da revisão, com a identidade verificada (a verificação está em preparação), você fica ativo e aparece na lista de avaliadores da sua cidade.",
] as const;

export const TITULO_LAUDO = "O que o laudo traz";

const resultados = Object.values(ROTULO_RESULTADO).map((r) => r.toLowerCase());

/** Cada linha com o quadro e as secções do modelo do laudo (conteudoLaudo) que ela descreve. */
export const O_QUE_O_LAUDO_TRAZ: readonly { texto: string; quadro: readonly string[]; secoes: readonly string[] }[] = [
  { texto: "O imóvel e a cidade, a data da visita e você, pelo nome curto e o número de credenciado.", quadro: ["Imóvel", "Visita", "Avaliador credenciado"], secoes: [] },
  {
    texto: `O resultado (${resultados.slice(0, -1).join(", ")} ou ${resultados.at(-1)}) e o nível que o imóvel sustenta.`,
    quadro: ["Resultado", "Nível sustentado"],
    secoes: [],
  },
  { texto: "O resumo por grupo do checklist e os itens não conformes, com a sua observação.", quadro: [], secoes: ["RESUMO POR GRUPO", "ITENS NÃO CONFORMES"] },
  { texto: "A exposição ao ruído e a internet medida na visita.", quadro: [], secoes: ["RUÍDO", "INTERNET MEDIDA NA VISITA"] },
  { texto: "O próximo passo do proprietário e a sua assinatura. A Viva guarda o registro, com número e hash.", quadro: [], secoes: ["PRÓXIMO PASSO", "ASSINATURA DO AVALIADOR"] },
];
