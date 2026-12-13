/*
  Mapa da transformação do modelo do dinheiro, passo 1 (docs/mapa-transformacao-modelo-do-dinheiro.md, secção 6): a ORDEM DE
  LIBERTAÇÃO da caução, SÓ COMO ESTADO. PURO: lê o acerto e diz quanto a custódia libertaria a cada parte quando o termo
  fechar; não grava, não chama ninguém, não move dinheiro. Atrás de CAUCAO_CUSTODIA_ATIVA (desligada: devolve null).
  Nenhuma tela a usa ainda: entra com o parecer jurídico da forma de custódia (item 77).
  A conta é a do regime dos itens que já existe (devolucao-nos-itens.ts): só o dano provado vai ao proprietário — os
  descontos aceitos e os sem resposta, nunca os retirados; com a disputa acabada, o valor fixado; com item contestado e a
  disputa por acabar, ou com a janela de resposta aberta, ainda não há termo.
*/
import { CAUCAO_CUSTODIA_ATIVA } from "../flags.ts";
import { descontosValem, origemDosDescontos, valorDevidoNosItens, type FimDaDisputa } from "./devolucao-nos-itens.ts";
import type { OrigemDosDescontos } from "../fiscal/documento.ts";

/** O parecer da saída: sem desconto, o silêncio do dono até ao dia 7 (vira liberação integral), com descontos, ou ainda nenhum. */
export type ParecerDaSaida = "sem_desconto" | "silencio" | "com_descontos" | null;

export type OrdemDeLibertacao =
  | { estado: "aguardando_termo" }
  | {
      estado: "pronta";
      caucao: number;
      aoMorador: number;
      aoProprietario: number;
      origem: "sem_desconto" | "silencio" | OrigemDosDescontos;
    };

const centavos = (n: number) => Math.round(Number(n) * 100);

export function ordemDeLibertacao(
  p: {
    caucao: number;
    parecer: ParecerDaSaida;
    itens: readonly { valor: number; status: string }[];
    fim: FimDaDisputa;
    respostasEm: string | null;
    avisoParecerEm: string | null;
    agora: Date;
  },
  ativa: boolean = CAUCAO_CUSTODIA_ATIVA,
): OrdemDeLibertacao | null {
  if (!ativa) return null;
  const caucao = centavos(p.caucao);
  if (p.parecer === "sem_desconto" || p.parecer === "silencio") {
    return { estado: "pronta", caucao: caucao / 100, aoMorador: caucao / 100, aoProprietario: 0, origem: p.parecer };
  }
  if (p.parecer !== "com_descontos") return { estado: "aguardando_termo" };
  if (!descontosValem(p)) return { estado: "aguardando_termo" };
  const devido = valorDevidoNosItens(p);
  if (devido == null) return { estado: "aguardando_termo" };
  const aoMorador = Math.min(caucao, Math.max(0, centavos(devido)));
  const aoProprietario = caucao - aoMorador;
  const origem = origemDosDescontos({ fim: p.fim, temDescontos: true }) ?? "aceitos";
  return { estado: "pronta", caucao: caucao / 100, aoMorador: aoMorador / 100, aoProprietario: aoProprietario / 100, origem };
}
