/*
  Central, depois da tela 5 do check-in (#4812, regime da 0421). PURO.
  A equipe recebe o ITEM contestado, não o registo inteiro (lib/estadia/conferencia-item-a-item.ts,
  contestacoesParaCentral). Na tela do contrato do admin, para onde a fila da Central leva, a vistoria item a item mostra
  o contador e cada item contestado, com a nota e o motivo como foram escritos. A equipe só lê: nenhuma decisão nova
  nasce aqui (prazos e silêncio ficam os de lib/conferencia.ts).
*/
import { contadorDaConferencia, contestacoesParaCentral, type ContestacaoDeItem, type Contador, type RespostaGravada } from "../estadia/conferencia-item-a-item.ts";
import type { ParteConferencia, TipoConferencia } from "../conferencia.ts";
import { dataHoraBRT } from "../datas-brasilia.ts";

export const TEXTOS_ITEM_A_ITEM_EQUIPE = {
  regime: "Conferida item a item",
  aceites: "Aceites",
  contestadosContador: "Contestados",
  porConferir: "Por conferir",
  contestados: "Itens contestados",
  nenhumContestado: "Nenhum item contestado.",
} as const;

export interface BlocoItemAItemEquipe {
  contador: Contador;
  contestacoes: ContestacaoDeItem[];
}

/** O contador e as contestações por item de uma vistoria item a item (as mesmas regras da tela 5). */
export function blocoItemAItemEquipe(c: {
  conferenciaId: string;
  contratoId: string;
  tipo: TipoConferencia;
  itens: readonly { id: string; parte: ParteConferencia; comodo: string; descricao: string }[];
  respostas: readonly RespostaGravada[];
}): BlocoItemAItemEquipe {
  return { contador: contadorDaConferencia(c.tipo, c.itens, c.respostas), contestacoes: contestacoesParaCentral(c) };
}

const DA_PARTE: Record<ParteConferencia, string> = { proprietario: "pelo proprietário", inquilino: "pelo inquilino" };

/** "Registado pelo proprietário · contestado pelo inquilino em 10/12/2026 11:05 — motivo: …" (horário de Brasília). */
export function linhaDaContestacaoEquipe(c: Pick<ContestacaoDeItem, "capturadoPor" | "contestadoPor" | "motivo" | "contestadoEm">): string {
  const base = `Registado ${DA_PARTE[c.capturadoPor]} · contestado ${DA_PARTE[c.contestadoPor]} em ${dataHoraBRT(c.contestadoEm, { semEtiqueta: true })}`;
  return c.motivo ? `${base} — motivo: ${c.motivo}` : base;
}
