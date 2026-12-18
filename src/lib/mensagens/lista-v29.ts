/*
  §29, fatia 1 (telas 1, 2 e 8 do mockup mensagens-sequencia-completa-celular-17-12.html, aprovado): a lista das
  conversas, atrás da chave MENSAGENS_V29 (lib/flags.ts) até o Daniel a ver na prévia. PURO (node --test).
   • Os filtros do mockup são pela ORIGEM da conversa (Perguntas, Pedidos, Estadias), não pelo papel.
   • A origem vem do dado (`tipo`, da camada de dados). Sem ele, só o que é certo: contrato → estadia; a Viva → suporte.
     Pergunta e pedido não se adivinham (uma conversa de candidatura e uma de pergunta têm a mesma forma na lista).
   • A hora da lista é curta, no fuso de Brasília: "9:12", "ontem", "seg", "10/12".
*/
import type { PapelConversa } from "../mensagens-filtros.ts";

export type TipoConversa = "pergunta" | "pedido" | "estadia" | "suporte";

export const ROTULO_DO_TIPO: Readonly<Record<TipoConversa, string>> = {
  pergunta: "Pergunta",
  pedido: "Pedido",
  estadia: "Estadia",
  suporte: "Suporte",
};

export type FiltroV29 = "todas" | "perguntas" | "pedidos" | "estadias";

export const FILTROS_V29: readonly { id: FiltroV29; rotulo: string; tipo: TipoConversa | null }[] = [
  { id: "todas", rotulo: "Todas", tipo: null },
  { id: "perguntas", rotulo: "Perguntas", tipo: "pergunta" },
  { id: "pedidos", rotulo: "Pedidos", tipo: "pedido" },
  { id: "estadias", rotulo: "Estadias", tipo: "estadia" },
];

/** Os textos das telas 1, 2 e 8, exatos do mockup. */
export const TEXTOS_LISTA_V29 = {
  titulo: "Mensagens",
  vazioTitulo: "Ainda não tem conversas",
  vazioTexto: "Quando fizer uma pergunta num anúncio ou enviar um pedido, a conversa aparece aqui. Tudo fica guardado, do primeiro olá ao fim da estadia.",
  vazioBotao: "Buscar um imóvel",
  vazioNota: "As conversas com a equipe da Viva aparecem nesta mesma lista, com o nome da Viva.",
  notaMorador: "Cada conversa nasce ligada a um imóvel, a um pedido ou a uma estadia. Nunca é uma conversa solta.",
  notaProprietario: "Quem também mora pela Viva vê as conversas dele de morador na mesma lista. Os filtros separam os papéis.",
} as const;

export interface OrigemDaConversa {
  tipo?: TipoConversa | null;
  contratoId?: string;
  papel?: PapelConversa;
}

export function tipoDaConversa(c: OrigemDaConversa): TipoConversa | null {
  if (c.tipo) return c.tipo;
  if (c.contratoId) return "estadia";
  if (c.papel === "suporte") return "suporte";
  return null;
}

/** Uma linha da lista, pronta para o componente (components/mensagens/lista-conversas-v29.tsx). */
export interface ItemDaLista {
  id: string;
  nome: string;
  tipo: TipoConversa | null;
  hora: string;
  imovel: string;
  ultima: string;
  naoLidas: number;
  /** Capa do imóvel; sem ela, o desenho do mockup (fundo e ícone). */
  foto?: string;
  icone?: "casa" | "predio";
}

/** A conversa da caixa (lib/data/messages.ts, Conversation) como linha da lista; a hora é a da última mensagem. */
export function itemDaLista(
  c: OrigemDaConversa & { id: string; name: string; property: string; preview: string; naoLidas?: number; foto?: string; messages: readonly { enviadaEm?: string }[] },
  agora: Date = new Date(),
): ItemDaLista {
  const ultimaEm = [...c.messages].reverse().find((m) => m.enviadaEm)?.enviadaEm ?? null;
  return {
    id: c.id,
    nome: c.name,
    tipo: tipoDaConversa(c),
    hora: horaDaLista(ultimaEm, agora),
    imovel: c.property,
    ultima: c.preview,
    naoLidas: c.naoLidas ?? 0,
    ...(c.foto ? { foto: c.foto } : {}),
  };
}

export function conversasDoFiltro<T extends OrigemDaConversa>(cs: readonly T[], filtro: FiltroV29): T[] {
  const tipo = FILTROS_V29.find((f) => f.id === filtro)?.tipo ?? null;
  return tipo ? cs.filter((c) => tipoDaConversa(c) === tipo) : [...cs];
}

/**
 * §29, computador (fatia d1): a conversa aberta ao lado da lista. A pedida, se estiver na lista que se vê; senão a
 * primeira (o mockup mensagens-sequencia-completa-desktop-17-12.html abre a primeira, a Marina); sem conversas, nenhuma.
 */
export function conversaAberta(itens: readonly { id: string }[], pedida: string | null | undefined): string | null {
  if (pedida && itens.some((c) => c.id === pedida)) return pedida;
  return itens[0]?.id ?? null;
}

/** A nota do fim da lista: a do proprietário só no modo proprietário (tela 8); senão a da moradora (tela 1). */
export function notaDaLista(modo: "morador" | "proprietario" | "parceiro" | null | undefined): string {
  return modo === "proprietario" ? TEXTOS_LISTA_V29.notaProprietario : TEXTOS_LISTA_V29.notaMorador;
}

const FUSO = "America/Sao_Paulo";
export const DIAS = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"] as const;

export function diaEm(d: Date): { ano: number; mes: number; dia: number; hora: number; minuto: number } {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", { timeZone: FUSO, year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "2-digit", hourCycle: "h23" })
      .formatToParts(d)
      .map((x) => [x.type, x.value]),
  );
  return { ano: Number(p.year), mes: Number(p.month), dia: Number(p.day), hora: Number(p.hour), minuto: Number(p.minute) };
}

/** Dias de calendário em Brasília entre duas datas civis (sem horas de verão no meio). */
export function diasAtras(m: { ano: number; mes: number; dia: number }, h: { ano: number; mes: number; dia: number }): number {
  return Math.round((Date.UTC(h.ano, h.mes - 1, h.dia) - Date.UTC(m.ano, m.mes - 1, m.dia)) / 86_400_000);
}

/** "9:12" hoje; "ontem"; o dia curto até 6 dias antes ("seg"); depois "10/12" (e o ano, se for outro). */
export function horaDaLista(iso: string | null | undefined, agora: Date = new Date()): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const m = diaEm(d);
  const h = diaEm(agora);
  const dias = diasAtras(m, h);
  if (dias <= 0) return `${m.hora}:${String(m.minuto).padStart(2, "0")}`;
  if (dias === 1) return "ontem";
  if (dias < 7) return DIAS[new Date(Date.UTC(m.ano, m.mes - 1, m.dia)).getUTCDay()];
  const dm = `${String(m.dia).padStart(2, "0")}/${String(m.mes).padStart(2, "0")}`;
  return m.ano === h.ano ? dm : `${dm}/${m.ano}`;
}
