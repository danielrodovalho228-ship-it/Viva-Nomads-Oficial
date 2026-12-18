/*
  Frente (c) do fecho do menu, PR 2 (§45/§46, 18/12): os textos por modo das páginas partilhadas. PURO.
  As páginas partilhadas (FERRAMENTAS_PARTILHADAS e as Mensagens) abrem no modo em uso e não trocam o modo (§44, troca
  silenciosa). Os cartões e os destinos são os mesmos nos dois modos; o que muda é o texto, que fala com o modo aberto.
  O texto do Proprietário é o que a página já tinha (nada muda para quem está como dono).
*/
import { DESTINOS_DO_MAPA } from "../menu-unico/menu-unico.ts";

export type ModoDoTexto = "tenant" | "owner";
export type TextosDoModo = Readonly<Record<ModoDoTexto, string>>;

export function textoDoModo(textos: TextosDoModo, modo: ModoDoTexto): string {
  return textos[modo];
}

/** Ferramentas: o subtítulo da página, a introdução de cada grupo e a do "Para operar". */
export const TEXTOS_FERRAMENTAS = {
  subtitulo: {
    owner: "Tudo o que ajuda você a analisar, fechar e proteger a locação — em um só lugar.",
    tenant: "As ferramentas da Viva num só lugar: as que protegem a sua estadia e as de quem pensa em anunciar um imóvel.",
  },
  analise: {
    owner: "Entenda o retorno antes de anunciar ou de investir em móveis.",
    tenant: "Para quem pensa em anunciar um imóvel: o retorno e a comparação com o contrato tradicional.",
  },
  fechamento: {
    owner: "Do orçamento ao contrato assinado, com tudo registrado.",
    tenant: "O lado de quem anuncia: orçamento, fechamento e contrato. O seu contrato e a sua agenda também ficam registrados aqui.",
  },
  protecao: {
    owner: "Coberturas, garantias e registros que dão segurança à locação.",
    tenant: "Caução, verificação de identidade e manutenção: o que protege a sua estadia.",
  },
  operar: {
    owner: "O dia a dia das conversas e das estadias, sem repetir a mesma resposta.",
    tenant: "Respostas salvas e mensagens programadas, para as conversas do dia a dia.",
  },
} as const satisfies Record<string, TextosDoModo>;

/** Simulador do imóvel: o subtítulo. No Morador, diz para quem é a conta. */
export const SUBTITULO_SIMULADOR: TextosDoModo = {
  owner: "Rentabilidade, comparação com o contrato tradicional e retorno da mobília numa conta só, com os seus números.",
  tenant: "Para quem pensa em anunciar um imóvel: rentabilidade, comparação com o contrato tradicional e retorno da mobília numa conta só.",
};

/** Mensagens sem nenhuma conversa: o botão e o "Como funciona a conversa" de cada modo. */
export const ACOES_MENSAGENS_VAZIO: Readonly<Record<ModoDoTexto, { botao: { rotulo: string; href: string }; comoFunciona: string }>> = {
  tenant: { botao: { rotulo: "Buscar imóveis", href: "/buscar" }, comoFunciona: "/como-funciona#para-inquilinos" },
  owner: { botao: { rotulo: "Ver pedidos de moradia", href: DESTINOS_DO_MAPA.pedidosMoradia }, comoFunciona: "/como-funciona#para-proprietarios" },
};
