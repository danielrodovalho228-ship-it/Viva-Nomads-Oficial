/*
  E1370 — os desenhos próprios da Viva (src/components/ilustracoes/ilustracao-viva.tsx): os nomes e a paleta. PURO.
  A paleta é a das amostras aprovadas pelo Daniel (amostras-ilustracoes-viva.html), tal como estão: o teal dominante e os
  acentos azul, laranja e coral (decisão do Gerente, 09/12: quando o mockup aprovado e a regra geral divergem, ganha o
  mockup). Cada cor é um token ilustra-* em globals.css, com âmbito SÓ nos desenhos: botões, textos e chrome seguem nas
  cores da casa.
*/
// E1374 fornada 1 (09/12): "caminho" (a placa num caminho, para as 404) e "reparo" (a casa com a chave, para os erros).
// E1374 fornada 2 (09/12): "confirmado" (o envelope com o visto, para as confirmações).
// E1374 fornada 3 (10/12): "cidade" (os prédios, a casa e o alfinete, para os vazios de lugar).
// E1374 fornada 4 (10/12): "dinheiro" (a nota, as moedas e a seta de receber, para o cartão "Você recebe direto").
// E1374 fornada 6 (10/12): "agenda" (o calendário com o dia marcado), "manutencao" (a caixa de ferramentas) e
// "avisos" (o sino), para os vazios dos painéis.
export const NOMES_ILUSTRACAO = ["busca", "anunciar", "contrato", "seguranca", "conversa", "chaves", "checklist", "escolha", "criterios", "favoritos", "caminho", "reparo", "confirmado", "cidade", "dinheiro", "agenda", "manutencao", "avisos"] as const;

export type NomeIlustracao = (typeof NOMES_ILUSTRACAO)[number];

/** Os tokens das ilustrações e as cores exatas do mockup (as mesmas de globals.css). */
export const CORES_ILUSTRACAO = {
  "ilustra-teal": "#0f766e",
  "ilustra-teal-claro": "#12907f",
  "ilustra-tinta": "#17323f",
  "ilustra-azul": "#1d6fb8",
  "ilustra-azul-claro": "#bcd9f5",
  "ilustra-laranja": "#f2a93b",
  "ilustra-coral": "#ef6f6c",
  "ilustra-verde": "#2fa84f",
  "ilustra-chao": "#e8e2d2",
  "ilustra-papel": "#fdfcf9",
  "ilustra-linha": "#9db4c0",
} as const;

/** Classes de cor permitidas nos desenhos: fill-/stroke- dos tokens ilustra-* e o branco. */
export const PALETA_ILUSTRACAO: readonly string[] = [
  "fill-white",
  "stroke-white",
  ...Object.keys(CORES_ILUSTRACAO).flatMap((t) => [`fill-${t}`, `stroke-${t}`]),
];
