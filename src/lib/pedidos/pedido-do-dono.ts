/*
  Menu, telas 2 e 3 (mockup menu-destinos-celular, aprovado a 12/12/2026): os Pedidos de moradia do proprietário.
  - Tela 2: o mural de sempre (/dashboard/pedidos-cidade, abas e ordem por compatibilidade) ganha o filtro "Combinam
    comigo / Todos". Combina = compatível ou quase (a mesma situação que o cartão já mostra).
  - Tela 3: o detalhe de um pedido, montado da MESMA linha do mural (PedidoParaDono) — nada de leitura nova. Só os selos
    confirmados, os motivos só quando partilhados (E1418 F3), contacto só dentro da Viva até ao aceite.
  PURO.
*/
import { cidadeComUf } from "./interessados.ts";
import { textoMotivosParaDono } from "./motivos-pedido.ts";
import { dataPedidoBR, textoFaixaValor } from "./campos.ts";

export type FiltroCombina = "combinam" | "todos";
type Situacao = "compativel" | "quase" | "demais";

export const TEXTO_CONTACTO_SO_NA_VIVA = "Contacto só dentro da Viva, até ao aceite da proposta. Nada de telefone nem de conversa por fora.";

export function combinaComigo(p: { situacao: Situacao }): boolean {
  return p.situacao === "compativel" || p.situacao === "quase";
}

export function filtrarPorCombina<T extends { situacao: Situacao }>(lista: readonly T[], filtro: FiltroCombina): T[] {
  return filtro === "combinam" ? lista.filter(combinaComigo) : [...lista];
}

export function contagemDoFiltro(lista: readonly { situacao: Situacao }[]): Record<FiltroCombina, number> {
  return { combinam: lista.filter(combinaComigo).length, todos: lista.length };
}

const brl = (v: number) => `R$ ${Math.round(v).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".")}`;

export interface DetalheParaDono {
  titulo: string;
  selos: string[];
  linhas: { rotulo: string; valor: string }[];
  casas: string[];
  /** A porta "Convidar para conversar": o fluxo de oferta de sempre, com o imóvel que combina já escolhido. */
  convidar: string | null;
}

export function detalheDoPedidoParaDono(
  p: {
    id: string;
    cidade: string;
    uf: string | null;
    data_inicio: string;
    prazo_meses: number;
    orcamento_min: number | null;
    orcamento_mensal: number;
    qtd_ocupantes: number;
    motivos_partilhados: string[];
    situacao: Situacao;
    compat_imovel_id: string | null;
    compat_imovel_titulo: string | null;
    inquilino: { nome: string } | null;
    selos: { texto: string; ok: boolean }[];
    aba: "novos" | "respondidos" | "ignorados";
    encerrado: boolean;
  },
  minhas: readonly { id: string; title: string; monthlyPrice: number }[],
): DetalheParaDono {
  const casa = p.situacao !== "demais" && p.compat_imovel_id ? minhas.find((m) => m.id === p.compat_imovel_id) : undefined;
  const casas = casa ? [`${casa.title}, ${brl(casa.monthlyPrice)}/mês`] : [];
  const podeConvidar = p.aba === "novos" && !p.encerrado;
  const convidar = podeConvidar ? `/dashboard/pedidos-cidade?pedido=${encodeURIComponent(p.id)}${casa ? `&imovel=${encodeURIComponent(casa.id)}` : ""}` : null;
  return {
    titulo: `Pedido de ${p.inquilino?.nome ?? "Inquilino(a)"}`,
    selos: p.selos.filter((s) => s.ok).map((s) => s.texto),
    linhas: [
      { rotulo: "Onde", valor: cidadeComUf(p.cidade, p.uf) },
      { rotulo: "Entrada", valor: dataPedidoBR(`${p.data_inicio}T12:00:00Z`) },
      { rotulo: "Quanto tempo", valor: `${p.prazo_meses} ${p.prazo_meses === 1 ? "mês" : "meses"}` },
      { rotulo: "Pessoas", valor: String(p.qtd_ocupantes) },
      { rotulo: "Orçamento por mês, tudo incluído", valor: textoFaixaValor(p.orcamento_min, p.orcamento_mensal) },
      { rotulo: "Motivos partilhados", valor: textoMotivosParaDono(p.motivos_partilhados) },
    ],
    casas,
    convidar,
  };
}
