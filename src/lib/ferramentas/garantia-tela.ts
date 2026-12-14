/*
  E1476 (Pista 4, ronda 6 sobre a F0, tela 17 "Garantia locatícia"). PURO. As regras da caução à vista e o cartão do
  seguro-fiança. Os números vêm da regra única (caucao-regra.ts / REGRAS_CONTRATO). O texto regulado vence o mockup: a
  caução é paga direto ao proprietário, nunca "guardada na Viva". PROPOSTA DE TEXTO para "Onde fica", "Devolução", a
  nota e o seguro-fiança.
*/
import { REGRA_CAUCAO_BASE } from "../caucao-regra.ts";
import { REGRAS_CONTRATO } from "../../config/planos.ts";
import { numeroPublicoContrato } from "../contrato-ref.ts";
import { formatBRL } from "../utils.ts";

export const REGRAS_CAUCAO_VISIVEIS: readonly { rotulo: string; valor: string }[] = [
  { rotulo: "Valor", valor: REGRA_CAUCAO_BASE },
  { rotulo: "Teto", valor: `${REGRAS_CONTRATO.caucaoMaxAlugueis} meses de aluguel` },
  { rotulo: "Onde fica", valor: "Paga direto a você" },
  { rotulo: "Devolução", valor: "Depois da conferência de saída" },
];

export const NOTA_CAUCAO = "Desconto só do que a conferência de saída provar; o restante volta ao morador.";

export const SEGURO_FIANCA = {
  titulo: "Seguro-fiança",
  texto: "Quando o seguro-fiança é a garantia escolhida, não há caução: as duas não se somam. Via parceiro, em estruturação.",
} as const;

/**
 * E1471 F6+, tela 17: a linha de cada contrato com caução. O mockup diz "R$ 4.100 guardados"; o texto regulado diz que a
 * caução é paga direto ao proprietário, com o estado real ao lado.
 */
export function caucaoPorContrato(
  linhas: readonly { contratoId: string; valor: number; status: string }[],
): { contratoId: string; texto: string }[] {
  const porContrato = new Map<string, { valor: number; status: string }>();
  for (const x of linhas) {
    const atual = porContrato.get(x.contratoId);
    porContrato.set(x.contratoId, { valor: (atual?.valor ?? 0) + x.valor, status: atual?.status ?? x.status });
  }
  return [...porContrato].map(([contratoId, c]) => ({
    contratoId,
    texto: `No contrato ${numeroPublicoContrato(contratoId)}: ${formatBRL(c.valor)} de caução, paga direto a você (${c.status}).`,
  }));
}
