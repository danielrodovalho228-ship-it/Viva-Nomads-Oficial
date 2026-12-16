/*
  Fechamento da conferência de entrada/saída (Prompt 56, D5) — PURO, node --test.
  O hash de fechamento cobre itens, fotos (o hash de cada arquivo), respostas e laudo. Ele é gravado uma vez, quando
  as duas partes respondem, quando a janela de 48 h encerra (entrada: depois da entrada, 35B; saída: depois da saída)
  ou, no encerramento antecipado, quando a equipe conclui. Depois dele nada muda; a correção vira versão nova
  (CND … v2) com motivo. Sempre registra quem não respondeu.
*/

import { janelaEncerrada, ladoQueCaptura, ladoQueConfirma, type EntradaDoContrato } from "../conferencia.ts";
import { CHAVES_CONFORTO } from "../../config/conforto-minimo.ts";
import { CHAVE_RUIDO_CONFERENCIA, CHAVES_NIVEL } from "../../config/niveis.ts";

/** Ordem fixa da seção no texto do hash: mínimo, itens de nível (59.1), ruído; o resto em ordem alfabética. */
const ORDEM_CONFORTO: readonly string[] = [...CHAVES_CONFORTO, ...CHAVES_NIVEL, CHAVE_RUIDO_CONFERENCIA];
const posConforto = (k: string) => (ORDEM_CONFORTO.includes(k) ? ORDEM_CONFORTO.indexOf(k) : ORDEM_CONFORTO.length);

export type MotivoFechamento = "duas_respostas" | "janela_encerrada" | "encerramento_concluido";
export type ParteFechamento = "proprietario" | "inquilino";

export interface EstadoParaFechar {
  conferenciaId: string;
  contrato: string;
  tipo: "entrada" | "saida";
  /**
   * Check-in, tela 5 (0421): só "item_a_item" entra aqui. Ausente = a Opção B (o registo inteiro), como antes.
   * Decide quem fica "Sem resposta" (semResposta); o texto do hash não o escreve.
   */
  regime?: "item_a_item";
  /** precisaReparo (Prompt 38): só entra no texto quando marcado — o conteúdo de quem não marcou não muda. */
  itens: { id?: string; parte: ParteFechamento; comodo: string; descricao: string; fotoPath: string | null; criadoEm: string; precisaReparo?: boolean }[];
  respostas: { parte: ParteFechamento; decisao: string; motivo: string | null; decididoEm: string }[];
  /**
   * Check-in, tela 5 (0421): a resposta a cada item, na conferência item a item. Entra logo abaixo do item respondido.
   * Ausente/vazia = não entra no texto (o conteúdo das conferências da Opção B não muda).
   */
  itemRespostas?: { itemId: string; parte: ParteFechamento; decisao: string; motivo: string | null; fotoPath: string | null; decididoEm: string }[];
  laudo: { path: string; parte: ParteFechamento; criadoEm: string } | null;
  /**
   * Prompt 59: seção "Padrão mínimo" do morador (só na entrada). Ausente/vazia = não entra no texto (o conteúdo das
   * conferências sem a seção não muda).
   */
  conforto?: { chave: string; confere: boolean; texto: string | null; fotoPath: string | null }[];
  /** Hash (sha256) de cada arquivo: fotos e laudo, pelo caminho. */
  hashes: Record<string, string>;
}

export const ROTULO_FECHAMENTO: Record<MotivoFechamento, string> = {
  duas_respostas: "as duas partes responderam",
  janela_encerrada: "o prazo de 48 horas da conferência encerrou",
  encerramento_concluido: "a equipe concluiu o encerramento",
};

/** Quem não respondeu (fica registrado no fechamento). */
export function semResposta(e: Pick<EstadoParaFechar, "respostas"> & Partial<Pick<EstadoParaFechar, "regime" | "tipo" | "itens" | "itemRespostas">>): ParteFechamento[] {
  // Check-in, tela 5 (Pista 3, mordida do #4812): no item a item só o lado que confere responde, e falta-lhe a resposta
  // enquanto houver item do lado que captura sem resposta. Quem captura regista, não responde.
  if (e.regime === "item_a_item" && e.tipo) {
    const captura = ladoQueCaptura(e.tipo);
    const respondidos = new Set((e.itemRespostas ?? []).map((r) => r.itemId));
    const falta = (e.itens ?? []).some((i) => i.parte === captura && !(i.id && respondidos.has(i.id)));
    return falta ? [ladoQueConfirma(e.tipo)] : [];
  }
  const responderam = new Set(e.respostas.map((r) => r.parte));
  return (["proprietario", "inquilino"] as const).filter((p) => !responderam.has(p));
}

/** As duas partes responderam: é hora de fechar. */
export function prontaParaFechar(respostas: { parte: ParteFechamento }[]): boolean {
  return new Set(respostas.map((r) => r.parte)).size >= 2;
}

/**
 * O conteúdo canônico do fechamento (o hash sai dele): ordem estável, cada foto e o laudo pelo hash do ARQUIVO.
 * Mudar qualquer item, foto, resposta ou laudo muda o hash.
 */
export function conteudoFechamento(e: EstadoParaFechar, motivo: MotivoFechamento): string {
  const itens = [...e.itens].sort((a, b) => (a.criadoEm < b.criadoEm ? -1 : a.criadoEm > b.criadoEm ? 1 : a.comodo.localeCompare(b.comodo)));
  const respostas = [...e.respostas].sort((a, b) => a.parte.localeCompare(b.parte));
  const foto = (p: string | null) => (p ? ` · foto sha256 ${e.hashes[p] ?? "indisponível"}` : "");
  const doItem = new Map((e.itemRespostas ?? []).map((r) => [r.itemId, r]));
  return [
    `Conferência de ${e.tipo} · contrato ${e.contrato} · ${e.conferenciaId}`,
    `Fechada porque ${ROTULO_FECHAMENTO[motivo]}.`,
    ...itens.flatMap((i) => {
      const r = i.id ? doItem.get(i.id) : undefined;
      return [
        `Item (${i.parte}) ${i.comodo}: ${i.descricao}${i.precisaReparo ? " · precisa de reparo" : ""}${foto(i.fotoPath)}`,
        ...(r ? [`Resposta do item (${r.parte}) ${r.decisao} em ${r.decididoEm}${r.motivo ? ` · motivo: ${r.motivo}` : ""}${foto(r.fotoPath)}`] : []),
      ];
    }),
    ...[...(e.conforto ?? [])]
      .sort((a, b) => posConforto(a.chave) - posConforto(b.chave) || a.chave.localeCompare(b.chave))
      .map((c) => `Padrão mínimo (inquilino) ${c.chave}: ${c.confere ? "confere" : `não confere · ${c.texto ?? ""}`}${c.fotoPath ? ` · foto sha256 ${e.hashes[c.fotoPath] ?? "indisponível"}` : ""}`),
    ...respostas.map((r) => `Resposta (${r.parte}) ${r.decisao} em ${r.decididoEm}${r.motivo ? ` · motivo: ${r.motivo}` : ""}`),
    ...semResposta(e).map((p) => `Sem resposta: ${p}`),
    e.laudo ? `Laudo (${e.laudo.parte}) sha256 ${e.hashes[e.laudo.path] ?? "indisponível"}` : "Sem laudo",
  ].join("\n");
}

/** Conteúdo de uma correção (CND … vN): o hash do fechamento original, o motivo e o texto. */
export function conteudoCorrecao(p: { fechamentoHash: string; versao: number; motivo: string; texto: string }): string {
  return [`Correção v${p.versao} da conferência fechada (sha256 ${p.fechamentoHash})`, `Motivo: ${p.motivo.trim()}`, p.texto.trim()].join("\n");
}

/** Conferência aberta como a rotina diária a enxerga: tipo e as datas do contrato (início/fim + horários do imóvel). */
export interface ConferenciaAberta {
  id: string;
  tipo: "entrada" | "saida";
  datas: EntradaDoContrato;
  /** E1238: o prazo gravado quando a conferência nasceu (0369); null = de antes, calcula pela regra. */
  prazoGravado?: string | null;
}

/**
 * Quais conferências abertas a rotina fecha AGORA: as que passaram do prazo de 48 h do tipo delas (entrada: depois da
 * entrada; saída: depois da saída — prazoConferenciaSaida, correção do coordenador). Sem respostas também fecha: o
 * fechamento registra quem não respondeu. Antes do instante, nada.
 */
export function conferenciasParaFechar(abertas: ConferenciaAberta[], agora: Date): ConferenciaAberta[] {
  return abertas.filter((c) => janelaEncerrada(c.tipo, c.datas, agora, c.prazoGravado ?? null));
}

/** A marca "precisa de reparo" (Prompt 38) só pode ser feita antes do fechamento. */
export function podeMarcarReparo(c: { fechadaEm: string | null }): boolean {
  return !c.fechadaEm;
}
