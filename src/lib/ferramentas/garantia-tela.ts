/*
  E1476 (Pista 4, ronda 6 sobre a F0, tela 17 "Garantia locatícia"). PURO. As regras da caução à vista e o cartão do
  seguro-fiança. Os números vêm da regra única (caucao-regra.ts / REGRAS_CONTRATO). O texto regulado vence o mockup: a
  caução é paga direto ao proprietário, nunca "guardada na Viva". "Onde fica" lê a frase pública regulada (CAUCAO_FRASE, decisão do coordenador de 14/12:
  a verdade de hoje). PROPOSTA DE TEXTO para "Devolução", a nota e o seguro-fiança.
*/
import { REGRA_CAUCAO_BASE } from "../caucao-regra.ts";
import { CAUCAO_FRASE } from "../faixas.ts";
import { REGRAS_CONTRATO } from "../../config/planos.ts";

export const REGRAS_CAUCAO_VISIVEIS: readonly { rotulo: string; valor: string }[] = [
  { rotulo: "Valor", valor: REGRA_CAUCAO_BASE },
  { rotulo: "Teto", valor: `${REGRAS_CONTRATO.caucaoMaxAlugueis} meses de aluguel` },
  { rotulo: "Onde fica", valor: CAUCAO_FRASE },
  { rotulo: "Devolução", valor: "Depois da conferência de saída" },
];

export const NOTA_CAUCAO = "Desconto só do que a conferência de saída provar; o restante volta ao morador.";

export const SEGURO_FIANCA = {
  titulo: "Seguro-fiança",
  texto: "Quando o seguro-fiança é a garantia escolhida, não há caução: as duas não se somam. Via parceiro, em estruturação.",
} as const;
