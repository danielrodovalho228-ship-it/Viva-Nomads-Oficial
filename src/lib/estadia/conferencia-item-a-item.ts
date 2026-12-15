/*
  Check-in, tela 5 (ordem do Gerente de 15/12/2026; decisão (A) do coordenador: o mockup checkin-checkout-completo
  substitui a Option B do Prompt 35B) — a conferência ITEM A ITEM. PURO, sem banco.
  - Um lado captura, o outro confere: na entrada o morador captura e o proprietário confere; na saída, ao contrário.
    É o que diz a tela 5 do mockup (a moradora, na saída, lê "O Paulo registou…" e aceita ou contesta).
  - O lado que confere responde a cada item, uma vez: "confere" (aceite) ou "contesta" (motivo obrigatório e, se
    quiser, uma foto dele). O contestado segue para a divergência (a Central recebe o ITEM, não o registo inteiro).
  - O regime é a coluna conferencias.regime (0421): as conferências de antes são todas da Option B e ficam no regime em
    que nasceram (lidas e mostradas como antes; o fecho e o acerto continuam a lê-las); as que abrem a partir da tela 5
    nascem item a item (abrirConferencia).
  - As notas das partes ficam como foram escritas; nenhuma sugestão automática entra como decisão.
  - O prazo e o silêncio são os de hoje (lib/conferencia.ts: prazoDaJanela, janelaEncerrada; o fecho na rotina).
  O banco repete as regras (migração 0421 da Code 2): uma resposta por item, só do lado confirmador, dentro do prazo.
*/
import { rotuloEstadoItem } from "./roteiro-conferencia.ts";
import { ladoQueCaptura, ladoQueConfirma, type DecisaoItem, type ParteConferencia, type RegimeConferencia, type RespostaItem, type TipoConferencia } from "../conferencia.ts";

/*
  A regra de cada resposta (o regime, o lado confirmador, o item do lado que captura, uma vez, o prazo, o motivo e a foto)
  é a de lib/conferencia.ts (decidirRespostaItem, da migração 0421 da Code 2), que o banco repete. Aqui fica o que a
  tela 5 mostra e o que a Central recebe.
*/

/** A resposta de um item como o banco a guarda (conferencia_item_respostas, 0421: uma por item). */
export interface RespostaGravada extends RespostaItem {
  parte: ParteConferencia;
  decisao: DecisaoItem;
  motivo: string | null;
  fotoPath: string | null;
  decididoEm: string;
}

/** Os itens que se conferem: os do lado que captura. Os do outro lado (registados no regime antigo) só se leem. */
export function itensParaConferir<T extends { parte: ParteConferencia }>(tipo: TipoConferencia, itens: readonly T[]): T[] {
  return itens.filter((i) => i.parte === ladoQueCaptura(tipo));
}

export const ERRO_REGIME_ANTERIOR = "Esta vistoria foi feita no regime anterior (cada lado respondeu ao registo inteiro) e fica como está.";

export type SituacaoItem = "aceite" | "contestado" | "por_conferir";

/** A resposta que vale para o item: a primeira gravada (o banco só aceita uma). */
export function respostaDoItem(itemId: string, respostas: readonly RespostaGravada[]): RespostaGravada | null {
  return [...respostas].filter((r) => r.itemId === itemId).sort((a, b) => a.decididoEm.localeCompare(b.decididoEm))[0] ?? null;
}

export function estadoDoItem(itemId: string, respostas: readonly RespostaGravada[]): SituacaoItem {
  const r = respostaDoItem(itemId, respostas);
  return !r ? "por_conferir" : r.decisao === "confere" ? "aceite" : "contestado";
}

export interface Contador {
  aceites: number;
  contestados: number;
  porConferir: number;
  total: number;
}

export function contadorDaConferencia(tipo: TipoConferencia, itens: readonly { id: string; parte: ParteConferencia }[], respostas: readonly RespostaGravada[]): Contador {
  const c: Contador = { aceites: 0, contestados: 0, porConferir: 0, total: 0 };
  for (const i of itensParaConferir(tipo, itens)) {
    const s = estadoDoItem(i.id, respostas);
    c.total++;
    if (s === "aceite") c.aceites++;
    else if (s === "contestado") c.contestados++;
    else c.porConferir++;
  }
  return c;
}

export type ItemNaLista<T> = T & { situacao: SituacaoItem; resposta: RespostaGravada | null };

/** Os itens a conferir por cômodo, na ordem em que foram registados (o cômodo na ordem do seu primeiro item). */
export function listaPorComodo<T extends { id: string; parte: ParteConferencia; comodo: string; criadoEm: string }>(
  tipo: TipoConferencia,
  itens: readonly T[],
  respostas: readonly RespostaGravada[],
): { comodo: string; itens: ItemNaLista<T>[] }[] {
  const grupos = new Map<string, ItemNaLista<T>[]>();
  const ordenados = [...itensParaConferir(tipo, itens)].sort((a, b) => a.criadoEm.localeCompare(b.criadoEm));
  for (const i of ordenados) {
    const resposta = respostaDoItem(i.id, respostas);
    const linha = { ...i, situacao: estadoDoItem(i.id, respostas), resposta };
    grupos.set(i.comodo, [...(grupos.get(i.comodo) ?? []), linha]);
  }
  return [...grupos].map(([comodo, its]) => ({ comodo, itens: its }));
}

/** O que a Central recebe: um registo por ITEM contestado, com a nota e o motivo como foram escritos. */
export interface ContestacaoDeItem {
  conferenciaId: string;
  contratoId: string;
  tipo: TipoConferencia;
  itemId: string;
  comodo: string;
  descricao: string;
  capturadoPor: ParteConferencia;
  contestadoPor: ParteConferencia;
  motivo: string | null;
  fotoDaContestacao: string | null;
  contestadoEm: string;
}

export function contestacoesParaCentral(c: {
  conferenciaId: string;
  contratoId: string;
  tipo: TipoConferencia;
  itens: readonly { id: string; parte: ParteConferencia; comodo: string; descricao: string }[];
  respostas: readonly RespostaGravada[];
}): ContestacaoDeItem[] {
  return itensParaConferir(c.tipo, c.itens).flatMap((i) => {
    const r = respostaDoItem(i.id, c.respostas);
    if (!r || r.decisao !== "contesta") return [];
    return [
      {
        conferenciaId: c.conferenciaId,
        contratoId: c.contratoId,
        tipo: c.tipo,
        itemId: i.id,
        comodo: i.comodo,
        descricao: i.descricao,
        capturadoPor: i.parte,
        contestadoPor: r.parte,
        motivo: r.motivo,
        fotoDaContestacao: r.fotoPath,
        contestadoEm: r.decididoEm,
      },
    ];
  });
}

/** Os textos da tela 5 do mockup (Contestação) e os dois botões de cada item da lista (ordem do Gerente). */
export const TEXTOS_CONTESTACAO = {
  titulo: "Contestação",
  secaoItem: "O item contestado",
  secaoMotivo: "Motivo da contestação",
  exemploMotivo: "Ex.: A marca já estava na entrada, aparece na foto da vistoria.",
  notaViva: "Se os dois lados não concordarem, a equipe da Viva decide o que fica tratado, com as fotos dos dois lados. A Viva não decide quem paga: isso segue o contrato e o acerto.",
  enviar: "Enviar contestação",
  rodape: "Depois de confirmar ou contestar, a vistoria não pode mais ser alterada.",
  fotoEntrada: "Entrada",
  fotoSaida: "Saída",
  confere: "Confere",
  contestaComFoto: "Contesta com foto",
} as const;

/** "Paulo registou: <a nota como foi escrita>. Você pode aceitar…" — sem artigo (não se presume o género). */
export function fraseDoItemContestado(nome: string, descricao: string): string {
  return `${nome} registou: ${descricao}${/[.!?…]$/.test(descricao.trim()) ? "" : "."} Você pode aceitar ou contestar com o motivo.`;
}

/* ---- A vista da tela 5 (a página monta-a; testável sem React) ---- */

type ItemDaVista = { id: string; parte: ParteConferencia; comodo: string; descricao: string; estado?: string | null; fotoUrl: string | null; criadoEm: string };
type RespostaDaVista = RespostaGravada & { fotoUrl: string | null };

interface EntradaDaVista {
  tipo: TipoConferencia;
  regime: RegimeConferencia;
  encerrada: boolean;
  /** A parte de quem lê. */
  parte: ParteConferencia;
  itens: readonly ItemDaVista[];
  respostas: readonly RespostaDaVista[];
}

const NOME_DA_PARTE: Record<ParteConferencia, string> = { proprietario: "o proprietário", inquilino: "o morador" };

export function vistaParaConferir(p: EntradaDaVista) {
  const confere = p.parte === ladoQueConfirma(p.tipo);
  const podeResponder = p.regime === "item_a_item" && confere && !p.encerrada;
  const aviso = p.encerrada
    ? "O prazo para conferir já terminou."
    : confere
      ? null
      : `Quem confere esta vistoria é ${NOME_DA_PARTE[ladoQueConfirma(p.tipo)]}. Você registou os itens e acompanha aqui as respostas.`;
  const comodos = listaPorComodo(p.tipo, p.itens, p.respostas).map((c) => ({
    comodo: c.comodo,
    itens: c.itens.map((i) => {
      const r = i.resposta ? p.respostas.find((x) => x.itemId === i.id && x.decididoEm === i.resposta!.decididoEm) : null;
      return { id: i.id, descricao: i.descricao, estado: rotuloEstadoItem(i.estado ?? null), fotoUrl: i.fotoUrl, situacao: i.situacao, resposta: r ? { motivo: r.motivo, fotoUrl: r.fotoUrl } : null };
    }),
  }));
  return { podeResponder, aviso, comodos, contador: contadorDaConferencia(p.tipo, p.itens, p.respostas) };
}

const chaveDoComodo = (nome: string) => nome.trim().replace(/\s+/g, " ").toLocaleLowerCase("pt-BR");

/**
 * O que a contestação de UM item mostra (a tela 5 do mockup), ou null quando ela não abre para quem lê: só o lado que
 * confere, no regime item a item, dentro do prazo, num item a conferir ainda sem resposta.
 * Na saída, a foto da entrada é a primeira do mesmo cômodo na conferência de entrada (como na tela 4).
 */
export function contestacaoDoItem(p: EntradaDaVista & { itemId: string; imovel: string; itensEntrada: readonly Pick<ItemDaVista, "comodo" | "fotoUrl">[] }) {
  const v = vistaParaConferir(p);
  if (!v.podeResponder) return null;
  const item = itensParaConferir(p.tipo, p.itens).find((i) => i.id === p.itemId);
  if (!item || estadoDoItem(item.id, p.respostas) !== "por_conferir") return null;
  const momento = p.tipo === "entrada" ? "Vistoria de entrada" : "Vistoria de saída";
  const daEntrada = p.itensEntrada.find((i) => i.fotoUrl && chaveDoComodo(i.comodo) === chaveDoComodo(item.comodo))?.fotoUrl ?? null;
  return {
    contexto: `${item.comodo} · ${momento} · ${p.imovel}`,
    descricao: item.descricao,
    fotoEntrada: p.tipo === "entrada" ? item.fotoUrl : daEntrada,
    fotoSaida: p.tipo === "entrada" ? null : item.fotoUrl,
  };
}
