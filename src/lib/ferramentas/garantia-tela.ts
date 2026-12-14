/*
  E1476 (Pista 4, ronda 6 sobre a F0, tela 17 "Garantia locatícia"). PURO. As regras da caução à vista e o cartão do
  seguro-fiança. Os números vêm da regra única (caucao-regra.ts / REGRAS_CONTRATO). "Onde fica" diz a frase única da caução,
  a da tela 16 (CAUCAO_ONDE_FICA; decisão do Gerente, ronda de 14/12). PROPOSTA DE TEXTO para "Devolução", a nota e o
  seguro-fiança.
*/
import { REGRA_CAUCAO_BASE } from "../caucao-regra.ts";
import { REGRAS_CONTRATO } from "../../config/planos.ts";
import { numeroPublicoContrato } from "../contrato-ref.ts";
import { CAUCAO_ONDE_FICA } from "../caucao-estado.ts";
import { formatBRL } from "../utils.ts";

export const REGRAS_CAUCAO_VISIVEIS: readonly { rotulo: string; valor: string }[] = [
  { rotulo: "Valor", valor: REGRA_CAUCAO_BASE },
  { rotulo: "Teto", valor: `${REGRAS_CONTRATO.caucaoMaxAlugueis} meses de aluguel` },
  { rotulo: "Onde fica", valor: CAUCAO_ONDE_FICA },
  { rotulo: "Devolução", valor: "Depois da conferência de saída" },
];

export const NOTA_CAUCAO = "Desconto só do que a conferência de saída provar; o restante volta ao morador.";

export const SEGURO_FIANCA = {
  titulo: "Seguro-fiança",
  texto: "Quando o seguro-fiança é a garantia escolhida, não há caução: as duas não se somam. Via parceiro, em estruturação.",
} as const;

/**
 * E1471 F6+, tela 17: a linha de cada contrato com caução, com a frase única de onde fica (a da tela 16) e o estado real
 * ao lado.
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
    texto: `No contrato ${numeroPublicoContrato(contratoId)}: ${formatBRL(c.valor)} de caução · ${CAUCAO_ONDE_FICA} (${c.status}).`,
  }));
}
