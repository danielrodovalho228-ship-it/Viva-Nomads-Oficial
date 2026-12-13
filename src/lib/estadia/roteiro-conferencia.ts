/*
  Check-in, tela 3 (ordem do Gerente de 12/12/2026): o roteiro da conferência, cômodo a cômodo, no padrão F1 (protótipo
  aprovado, telas 2 a 4), no modelo actual (Option B: cada lado registra os seus itens). PURO.
  - Cômodos: a base comum (todo imóvel tem entrada, sala e cozinha), os quartos da ficha congelada no contrato (E660),
    os banheiros do anúncio e os cômodos que alguém já registrou com outro nome. Nada de cômodo inventado por imóvel.
  - Estado do item: os seis achados do protótipo, guardados em conferencia_itens.estado (0414). O item antigo fica sem.
  - Progresso: cada item vai para a conta no momento em que é registrado; "feito" é o cômodo onde quem lê já registrou.
  - Fica de fora: o tempo por cômodo (sem fonte: os minutos do protótipo são de ensaio) e o vídeo do percurso
    (capacidade nova, estacionada).
*/
import type { ParteConferencia, TipoConferencia } from "../conferencia.ts";
import type { FichaDentro } from "../ficha-dentro/ficha-dentro.ts";
import { HREF_ESTADIA, type PapelEstadia } from "./estadia.ts";
import { HREF_ABERTURA_CONFERENCIA } from "./abertura-conferencia.ts";

export const COMODOS_BASE = ["Entrada e fachada", "Sala", "Cozinha"] as const;

export const ESTADOS_ITEM = [
  { valor: "ok", rotulo: "OK" },
  { valor: "desgaste_normal", rotulo: "Desgaste normal" },
  { valor: "sujeira", rotulo: "Sujeira" },
  { valor: "dano", rotulo: "Dano" },
  { valor: "falta", rotulo: "Falta" },
  { valor: "nao_verificado", rotulo: "Não verificado" },
] as const;

export type EstadoItem = (typeof ESTADOS_ITEM)[number]["valor"];

export const TEXTO_PROGRESSO_SALVO = "Cada item fica guardado na sua conta assim que você o registra. Pode parar e voltar depois.";

export const HREF_ROTEIRO = (contratoId: string, tipo: TipoConferencia) => `${HREF_ABERTURA_CONFERENCIA(contratoId, tipo)}/roteiro`;
export const HREF_COMODO = (contratoId: string, tipo: TipoConferencia, comodo: string) => `${HREF_ROTEIRO(contratoId, tipo)}?comodo=${encodeURIComponent(comodo)}`;

export function estadoItemValido(v: unknown): v is EstadoItem {
  return ESTADOS_ITEM.some((e) => e.valor === v);
}

export function rotuloEstadoItem(v: string | null | undefined): string | null {
  return ESTADOS_ITEM.find((e) => e.valor === v)?.rotulo ?? null;
}

/** A chave de comparação de um cômodo: sem diferença de caixa nem de espaços. */
const chave = (nome: string) => nome.trim().replace(/\s+/g, " ").toLocaleLowerCase("pt-BR");

export function comodosDoRoteiro(ficha: FichaDentro | null, banheiros: number | null, itens: { comodo: string }[]): string[] {
  const lista: string[] = [];
  const vistos = new Set<string>();
  const por = (nome: string) => {
    const limpo = nome.trim().replace(/\s+/g, " ");
    if (!limpo || vistos.has(chave(limpo))) return;
    vistos.add(chave(limpo));
    lista.push(limpo);
  };
  COMODOS_BASE.forEach(por);
  (ficha?.quartos ?? []).forEach((q) => por(q.nome));
  const n = banheiros != null && banheiros > 0 ? Math.floor(banheiros) : 0;
  if (n === 1) por("Banheiro");
  for (let i = 1; n > 1 && i <= n; i++) por(`Banheiro ${i}`);
  itens.forEach((i) => por(i.comodo));
  return lista;
}

export interface EntradaRoteiro {
  contratoId: string;
  tipo: TipoConferencia;
  papel: PapelEstadia;
  ficha: FichaDentro | null;
  banheiros: number | null;
  itens: { parte: ParteConferencia; comodo: string; fotoUrl: string | null; estado?: string | null }[];
  /** Tela 4: na SAÍDA, os itens da conferência de entrada (os cômodos de lá entram no roteiro e as fotos vão ao lado). */
  entrada?: { id: string; parte: ParteConferencia; comodo: string; descricao: string; fotoUrl: string | null; estado?: string | null; criadoEm: string }[];
}

export interface ComodoRoteiro {
  nome: string;
  meus: number;
  outros: number;
  feito: boolean;
  href: string;
}

export interface Roteiro {
  comodos: ComodoRoteiro[];
  progresso: { feitos: number; total: number; texto: string; fotos: number; itens: number; percentual: number };
  proximo: string | null;
  botao: { rotulo: string; href: string };
  salvo: string;
}

export function roteiroDaConferencia(p: EntradaRoteiro): Roteiro {
  const nomes = comodosDoRoteiro(p.ficha, p.banheiros, [...(p.entrada ?? []), ...p.itens]);
  const meusItens = p.itens.filter((i) => i.parte === p.papel);
  const comodos = nomes.map((nome) => {
    const daqui = p.itens.filter((i) => chave(i.comodo) === chave(nome));
    const meus = daqui.filter((i) => i.parte === p.papel).length;
    return { nome, meus, outros: daqui.length - meus, feito: meus > 0, href: HREF_COMODO(p.contratoId, p.tipo, nome) };
  });
  const feitos = comodos.filter((c) => c.feito).length;
  const proximo = comodos.find((c) => !c.feito)?.nome ?? null;
  return {
    comodos,
    progresso: {
      feitos,
      total: comodos.length,
      texto: `${feitos} de ${comodos.length} cômodos`,
      fotos: meusItens.filter((i) => !!i.fotoUrl).length,
      itens: meusItens.length,
      percentual: comodos.length ? Math.round((feitos / comodos.length) * 100) : 0,
    },
    proximo,
    botao: proximo
      ? { rotulo: `${feitos === 0 ? "Começar" : "Continuar"} ${artigo(proximo)} ${proximo}`, href: HREF_COMODO(p.contratoId, p.tipo, proximo) }
      : // No fim, a resposta (confirmar ou contestar o registro do outro lado) é a de sempre, no contrato.
        { rotulo: "Conferir e responder", href: `${HREF_ESTADIA(p.contratoId)}/contrato#conferencia` },
    salvo: TEXTO_PROGRESSO_SALVO,
  };
}

/** "na Cozinha", "no Banheiro": o artigo pelo gênero do primeiro nome (os nomes da base e da ficha). */
function artigo(nome: string): string {
  const primeira = chave(nome).split(" ")[0];
  return ["entrada", "sala", "cozinha", "suíte", "suite", "varanda", "área", "area", "lavanderia", "garagem", "copa"].includes(primeira) ? "na" : "no";
}

export interface ItemCaptura {
  id: string;
  descricao: string;
  quem: string;
  estado: string | null;
  fotoUrl: string | null;
}

export interface CapturaComodo {
  nome: string;
  posicao: string;
  itens: ItemCaptura[];
  /** Tela 4: na saída, o que se registrou neste cômodo na entrada (dos dois lados), para pôr ao lado da foto de saída. */
  naEntrada: ItemCaptura[];
  voltar: string;
  seguinte: { nome: string; href: string } | null;
}

/** Um cômodo do roteiro, pelo nome que veio na URL — só se estiver no roteiro (nunca texto solto da URL na tela). */
export function capturaDoComodo(
  p: Omit<EntradaRoteiro, "itens"> & { itens: { id: string; parte: ParteConferencia; comodo: string; descricao: string; fotoUrl: string | null; estado?: string | null; criadoEm: string }[] },
  pedido: string | null,
): CapturaComodo | null {
  if (!pedido) return null;
  const nomes = comodosDoRoteiro(p.ficha, p.banheiros, [...(p.entrada ?? []), ...p.itens]);
  const i = nomes.findIndex((n) => chave(n) === chave(pedido));
  if (i < 0) return null;
  const nome = nomes[i];
  const outro = p.papel === "inquilino" ? "Proprietário" : "Morador";
  const doComodo = (lista: NonNullable<EntradaRoteiro["entrada"]>) =>
    lista
      .filter((it) => chave(it.comodo) === chave(nome))
      .sort((a, b) => a.criadoEm.localeCompare(b.criadoEm))
      .map((it) => ({ id: it.id, descricao: it.descricao, quem: it.parte === p.papel ? "Você" : outro, estado: rotuloEstadoItem(it.estado), fotoUrl: it.fotoUrl }));
  return {
    nome,
    posicao: `Cômodo ${i + 1} de ${nomes.length}`,
    itens: doComodo(p.itens),
    naEntrada: doComodo(p.entrada ?? []),
    voltar: HREF_ROTEIRO(p.contratoId, p.tipo),
    seguinte: i + 1 < nomes.length ? { nome: nomes[i + 1], href: HREF_COMODO(p.contratoId, p.tipo, nomes[i + 1]) } : null,
  };
}
