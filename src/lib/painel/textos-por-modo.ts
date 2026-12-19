/*
  Frente (c) do fecho do menu, PR 2 (§45/§46, 18/12): os textos por modo das páginas partilhadas. PURO.
  As páginas partilhadas (FERRAMENTAS_PARTILHADAS e as Mensagens) abrem no modo em uso e não trocam o modo (§44, troca
  silenciosa). Os cartões e os destinos são os mesmos nos dois modos; o que muda é o texto, que fala com o modo aberto.
  O texto do Proprietário é o que a página já tinha (nada muda para quem está como dono).
*/
import { DESTINOS_DO_MAPA } from "../menu-unico/menu-unico.ts";
import { REGRA_CONTATO_MENSAGENS_VAZIO, TEXTO_MENSAGENS_VAZIO } from "../mensagens-vazio.ts";
import { HREF_COMO_FUNCIONA_MORADORES } from "../como-funciona/ancoras.ts";

// §60 (coordenador, ponto B): o menu tem três modos (variante A). O texto cobre os três; um modo sem texto não compila
// e o teste textos-por-modo.test.ts falha.
export const MODOS_DO_TEXTO = ["tenant", "owner", "avaliador"] as const;
export type ModoDoTexto = (typeof MODOS_DO_TEXTO)[number];
export type TextosDoModo = Readonly<Record<ModoDoTexto, string>>;

export function textoDoModo(textos: TextosDoModo, modo: ModoDoTexto): string {
  return textos[modo];
}

/**
 * O modo do texto a partir do papel ativo (o mesmo da faixa e da barra: papelDaBarra/papelAtivo). Sem papel (admin nas
 * telas da equipe), vale o modo morador/dono por baixo.
 */
export function modoDoTexto(papel: "morador" | "proprietario" | "parceiro" | null, modo: "owner" | "tenant"): ModoDoTexto {
  if (papel === "parceiro") return "avaliador";
  if (papel === "proprietario") return "owner";
  if (papel === "morador") return "tenant";
  return modo;
}

/**
 * §60, ponto B: no modo Avaliador, as Ferramentas e o Simulador usam o texto do Proprietário (descreve as ferramentas sem
 * falar de uma estadia).
 */
function comAvaliadorDoDono(t: { owner: string; tenant: string }): TextosDoModo {
  return { owner: t.owner, tenant: t.tenant, avaliador: t.owner };
}

/** Ferramentas: o subtítulo da página, a introdução de cada grupo e a do "Para operar". */
export const TEXTOS_FERRAMENTAS = {
  subtitulo: comAvaliadorDoDono({
    owner: "Tudo o que ajuda você a analisar, fechar e proteger a locação — em um só lugar.",
    // §60: texto do coordenador ("em um", "sua"; "acompanham", porque nem todas protegem).
    tenant: "As ferramentas da Viva em um só lugar: as que acompanham sua estadia e as de quem pensa em anunciar um imóvel.",
  }),
  analise: comAvaliadorDoDono({
    owner: "Entenda o retorno antes de anunciar ou de investir em móveis.",
    tenant: "Para quem pensa em anunciar um imóvel: o retorno e a comparação com o contrato tradicional.",
  }),
  fechamento: comAvaliadorDoDono({
    owner: "Do orçamento ao contrato assinado, com tudo registrado.",
    // §60: só a primeira frase — a Agenda do grupo não mostra a agenda do morador (sem imóvel, só aponta para Visitas).
    tenant: "O lado de quem anuncia: orçamento, fechamento e contrato.",
  }),
  protecao: comAvaliadorDoDono({
    owner: "Coberturas, garantias e registros que dão segurança à locação.",
    // §60: sem "verificação de identidade" (não existe antes do CNPJ). Nomeia só o que os cartões do grupo mostram:
    // caução (Garantia locatícia) e manutenção (Solicitações); o contrato não é cartão deste grupo e sai da frase.
    tenant: "O que fica registrado e combinado na sua estadia: caução e manutenção.",
  }),
  operar: comAvaliadorDoDono({
    owner: "O dia a dia das conversas e das estadias, sem repetir a mesma resposta.",
    tenant: "Respostas salvas e mensagens programadas, para as conversas do dia a dia.",
  }),
} as const satisfies Record<string, TextosDoModo>;

/** Simulador do imóvel: o subtítulo. No Morador, diz para quem é a conta. */
export const SUBTITULO_SIMULADOR: TextosDoModo = comAvaliadorDoDono({
  owner: "Rentabilidade, comparação com o contrato tradicional e retorno da mobília numa conta só, com os seus números.",
  tenant: "Para quem pensa em anunciar um imóvel: rentabilidade, comparação com o contrato tradicional e retorno da mobília numa conta só.",
});

/**
 * Mensagens sem nenhuma conversa: o botão e o "Como funciona a conversa" de cada modo. §60, ponto B: no Avaliador, o botão
 * levaria à lista de pedidos de avaliação se ela estivesse em DESTINOS_DO_MAPA; não está, por isso não há botão. O
 * "Como funciona" também fica de fora: a página não tem seção para o avaliador.
 */
export interface AcoesDoVazio {
  /** O corpo do vazio. §62: Morador e Proprietário com o texto único do E764; o Avaliador com o próprio. */
  corpo: string;
  botao: { rotulo: string; href: string } | null;
  comoFunciona: string | null;
}
/**
 * §62 (coordenador): o texto de sempre fala de pedir um imóvel, o que não é a vida de um avaliador. A conversa do pedido
 * abre quando o pedido é enviado (criarPedido e enviarAoParceiro gravam as boas-vindas na hora), não no aceite: por isso o
 * fim da frase é o do envio, como o coordenador mandou nesse caso. §64: quem pede é o proprietário ou o morador do imóvel
 * (imovelDaPessoa aceita os dois), e a regra do contato vem da mesma constante e no mesmo lugar (no fim) dos outros modos.
 */
export const TEXTO_MENSAGENS_VAZIO_AVALIADOR = `Suas conversas aparecem aqui quando o proprietário ou o morador de um imóvel lhe envia um pedido de avaliação. ${REGRA_CONTATO_MENSAGENS_VAZIO}`;
export const ACOES_MENSAGENS_VAZIO: Readonly<Record<ModoDoTexto, AcoesDoVazio>> = {
  tenant: { corpo: TEXTO_MENSAGENS_VAZIO, botao: { rotulo: "Buscar um imóvel", href: "/buscar" }, comoFunciona: HREF_COMO_FUNCIONA_MORADORES }, // nota C do §60: a âncora nova (a antiga segue a funcionar)
  owner: { corpo: TEXTO_MENSAGENS_VAZIO, botao: { rotulo: "Ver pedidos de moradia", href: DESTINOS_DO_MAPA.pedidosMoradia }, comoFunciona: "/como-funciona#para-proprietarios" },
  avaliador: { corpo: TEXTO_MENSAGENS_VAZIO_AVALIADOR, botao: null, comoFunciona: null },
};

/**
 * §79 (coordenador, 19/12): o cartão da estadia a chegar no Início fala com quem o lê. O modo é o papel da conta NESTE
 * contrato (o servidor passa-o; a conta de dois papéis é dona num contrato e moradora noutro), e a inicial de cada
 * modo só mostra os contratos desse papel (estadiasDoModo). Só os dois modos de quem tem estadia: o Avaliador não tem.
 * A contagem fica como estava ("A próxima estadia começa em {n} dias" para o dono).
 */
export const TEXTOS_ESTADIA_A_CHEGAR = {
  /** O começo da contagem: "{este} começa em {n} dias". */
  inicioDaContagem: { owner: "A próxima estadia", tenant: "A sua estadia" },
  /** A linha do 1º pagamento já confirmado: o dono recebe, o morador paga. */
  entradaFeita: { owner: "Entrada recebida", tenant: "Entrada paga" },
  /** Depois do número do contrato. */
  assinadoPelasDuas: { owner: "assinado pelas duas partes", tenant: "assinado pelas duas partes" },
} as const satisfies Record<string, Readonly<Record<"owner" | "tenant", string>>>;
