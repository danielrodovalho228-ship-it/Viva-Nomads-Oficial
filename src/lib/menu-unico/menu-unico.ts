/*
  E1427 — o MENU ÚNICO. PURO (node --test). A mesma lista serve o celular e o computador: um menu só, que abre pela
  direita no ≡.

  Referência ATUAL (correcção do Gerente, 12/12/2026, "E1427 atualizado"): o Daniel mandou 7 prints reais do menu do
  aplicativo do Furnished Finder ("quero um menu igual") e o Gerente refez os mockups sobre eles —
  docs/mockups/menus-laterais-celular.html e menus-laterais-desktop.html, no ramo `mockups`. A estrutura que vale:
  - no topo, o cartão do perfil (foto, nome na cor da marca, "Ver perfil"), que leva ao Perfil;
  - uma lista PLANA de itens com ícone escuro e texto grande, sem cartões de grupo;
  - "Ferramentas do morador" e "Ferramentas do proprietário": dois grupos que abrem por dentro, no mesmo menu, para
    toda a conta (o interruptor "Ver como" caiu: os dois vivem juntos, como no aplicativo deles);
  - "Conta", que abre por dentro;
  - a marca de saída (↗) onde o deles tem;
  - Sair no fim e a versão centrada por baixo de tudo.
  Os NOMES são os do mockup (substituem, só no menu, os da fonte única do E1421).

  PRODUÇÃO (Gerente, 12/12/2026: o Daniel aprovou os mockups do menu e das telas seguintes): os DESTINOS são os do mapa
  de docs/mockups/menu-destinos-celular.html (telas 1 a 18), em DESTINOS_DO_MAPA. Onde a tela do mapa ainda não existe
  em produção, o item aponta para a rota do mapa e a lacuna fica em LACUNAS_DO_MAPA (até a tela chegar, a rota mostra a
  página que hoje faz o papel). Travas: e1427-producao-ligacoes.test.ts.

  E1487 (v3.1 do coordenador, 14/12, "Definindo o destino dos itens do menu"; o que vale agora sobre a lista de 12/12):
  - no topo, um "Início" único (as duas "Visão geral" com ?modo= saíram; a troca de modo vive hoje no seletor do topo do menu, E1487 variante A);
  - os grupos da v3.1, com os nomes lidos de config/menu-por-papel.ts (GRUPOS_DO_MENU): Minha moradia, Meus imóveis,
    Contratos e dinheiro, Mensagens e Ferramentas, o do avaliador; depois Conta e Ajuda; Sair por fim. "Ferramentas do
    morador" e "Ferramentas do proprietário" saíram. Só aparecem os grupos dos papéis da conta;
  - um perfil só: o cartão "Ver perfil" leva ao mesmo endereço da foto da faixa (/dashboard/conta/perfil).
  Os destinos do mapa (telas 2 a 18) ficam os mesmos; mudam só os grupos onde moram.

  Fica como antes: fora do menu os serviços de parceiros escondidos (E1368) e o plano gestor (E1375); a equipe vê a
  porta "Área da equipe"; o avaliador mantém o seu grupo (o mockup não o desenha).

  E1487, emenda variante A (decisão do Daniel de 15/12; a frase anterior "sem troca de modo" deixou de valer): o seletor
  de modo mora DENTRO do menu, logo abaixo do cartão do perfil, com o desenho do mockup A
  (docs/mockups/troca-modo-morador-proprietario.html). As opções são os papéis da conta; quem não tem imóvel vê "Anunciar
  meu imóvel" (o cadastro, sem mudar o modo). Com o modo dado, o menu mostra os grupos dele mais os comuns
  (config/menu-por-papel.ts, PAPEL_DOS_GRUPOS). O interruptor antigo do Início fica estacionado (não aparece).
*/
import { ABAS_MORADOR, ABAS_PARCEIRO, ABAS_PROPRIETARIO, HREF_SINO, type AbaPainel } from "../../config/abas-painel.ts";
import { TITULO_CONFIGURACOES } from "./configuracoes.ts";
import { SECOES_CONTA, itemDaSecao, type SecaoConta } from "../conta/secoes.ts";
import { MIN_IMOVEIS_ANALISE_CARTEIRA } from "../cobranca/regra.ts";
import { HREF_TELA_AVALIE, HREF_TELA_CONFIGURACOES, HREF_TELA_FALE, HREF_TELA_SAIR } from "./telas-do-fim.ts";
import { HREF_TAXAS_E_PAGAMENTOS, TITULO_TAXAS_E_PAGAMENTOS } from "../conta/taxas-e-pagamentos.ts";
import { HREF_DADOS_FISCAIS, TITULO_DADOS_FISCAIS } from "../conta/tela-dados-fiscais.ts";
import { HREF_DOCUMENTOS_E_VERIFICACAO, TITULO_DOCUMENTOS_E_VERIFICACAO } from "../conta/documentos-e-verificacao.ts";
import { HREF_MINHAS_VERIFICACOES, TITULO_MINHAS_VERIFICACOES } from "../verificacoes/minhas-verificacoes.ts";
import { HREF_ENTRADA_ANUNCIAR } from "../anuncio/entrada-anunciar.ts";
import { GRUPOS_DO_MENU, grupoNoModo, type ModoDoMenu } from "../../config/menu-por-papel.ts";
import { notaDoPapelInativo, type AguardandoPorPapel } from "../perfil/reputacao-do-modo.ts";
import { mostraSeletorDeModo } from "../papel/modo-da-entrada.ts";

export type IconeMenuUnico =
  | "pedidosMoradia" | "ferramentas" | "editar" | "imoveis" | "favoritos" | "buscas" | "conta" | "anunciar" | "fale"
  | "avaliar" | "configuracoes" | "avaliador" | "equipe" | "sair" | "buscar" | "pedir" | "proprietarios" | "avaliadores"
  | "comoFunciona" | "ajuda" | "inicio" | "moradia" | "dinheiro" | "mensagens";

/** Chave do número ao lado de uma folha (o mesmo contador da barra e do sino). */
export type ContadorMenu = "mensagens" | "interessados" | "avisos" | "propostas" | "pedidos" | "contratos";

export interface FolhaMenu {
  id: string;
  rotulo: string;
  href: string;
  contador?: ContadorMenu;
  /** A marca de saída (↗), onde o mockup a tem. */
  saida?: boolean;
}

export interface ItemMenuUnico {
  id: string;
  rotulo: string;
  icone: IconeMenuUnico;
  /** Linha de apoio debaixo do nome (só no menu do visitante). */
  descricao?: string;
  /** Folha direta (sem grupo). */
  href?: string;
  /** Grupo que abre por dentro. */
  filhos?: FolhaMenu[];
  contador?: ContadorMenu;
  /** A marca de saída (↗), onde o mockup a tem. */
  saida?: boolean;
}

/** O que a conta tem (conta única: todo usuário pode morar; proprietário = já anunciou; avaliador = parceria aprovada). */
export interface ContaDoMenu {
  morador: boolean;
  proprietario: boolean;
  avaliador: boolean;
  equipe: boolean;
  /** Estadia ativa: revela "Chamados" (a página das solicitações, como no menu de antes). */
  estadiaAtiva: boolean;
  /** Imóveis ativos do dono: a "Análise da carteira" abre a partir de MIN_IMOVEIS_ANALISE_CARTEIRA. */
  imoveisAtivos: number;
  /** A chave do programa de indicação (lib/flags.ts, PROGRAMA_INDICACAO). */
  indicacoes: boolean;
  /**
   * E1487 variante A (Daniel, 15/12): o modo ativo (o mesmo papel da barra de baixo e da faixa). Com ele, o menu mostra só
   * os grupos desse modo mais os comuns, e traz o seletor de modo. Sem ele (os protótipos do laboratório), a lista inteira.
   */
  modo?: ModoDoMenu;
  /** E1487-A (o trio, ponto 3): o que aguarda em cada papel (a loja do sino); o ponto do seletor lê daqui. */
  aguardando?: AguardandoPorPapel | null;
}

/** Uma opção do seletor de modo (um papel da conta). */
export interface OpcaoDoSeletor {
  papel: ModoDoMenu;
  rotulo: string;
  icone: "casa" | "chave" | "avaliador";
  ativo: boolean;
  /** E1487-A (o trio, ponto 3): no papel INATIVO, o ponto de atenção — há algo aguardando desse lado. */
  ponto?: boolean;
}

/** O seletor de modo do topo do menu (mockup A): os papéis da conta e, para quem não anunciou, "Anunciar meu imóvel". */
export interface SeletorDeModo {
  opcoes: OpcaoDoSeletor[];
  /** Conta sem imóvel: em lugar do Proprietário, a porta do cadastro (não muda o modo). */
  anunciar: { rotulo: string; href: string } | null;
  /** A linha de apoio por baixo ("Vendo a Viva como…"). */
  dica: string;
  /** E1487-A (o trio, ponto 3): a nota do que aguarda nos papéis inativos (os números do sino); vazia, nenhuma. */
  notas: string[];
  /**
   * §44 regra 4: a pílula (o seletor) só com dois papéis ou mais. Com um papel só, nada de "Você está como": fica apenas a
   * porta do cadastro ("Anunciar meu imóvel"), a única entrada de anunciar do painel (SM-4).
   */
  pilula: boolean;
}

export interface MenuUnico {
  /** O cartão do topo do painel (foto, nome, "Ver perfil"): leva ao Perfil. */
  perfil: string;
  /** A lista plana, na ordem do mockup (os grupos abrem por dentro). */
  itens: ItemMenuUnico[];
  sair: ItemMenuUnico;
  /** A versão, centrada no fim do painel. */
  versao: string;
  /** E1487 variante A: o seletor de modo, logo abaixo do cartão do perfil (só com o modo dado). */
  seletor?: SeletorDeModo;
}

/** A versão do site (a do package.json; a trava confere que as duas andam juntas). */
export const VERSAO_DA_VIVA = "0.1.0";


const sub = (abas: readonly AbaPainel[], aba: string, id: string) =>
  abas.find((a) => a.id === aba)?.subabas?.find((s) => s.id === id) ?? null;
const hrefDaAba = (abas: readonly AbaPainel[], id: string): string => {
  const a = abas.find((x) => x.id === id);
  if (!a) throw new Error(`menu único: aba ${id} não existe em abas-painel`);
  return a.href;
};
const hrefDaSub = (abas: readonly AbaPainel[], aba: string, id: string): string => {
  const s = sub(abas, aba, id);
  if (!s) throw new Error(`menu único: subaba ${aba}/${id} não existe em abas-painel`);
  return s.href;
};

/** O nome de uma aba do painel (a fonte única do E1421). */
const hrefRotulo = (abas: readonly AbaPainel[], id: string): string => {
  const a = abas.find((x) => x.id === id);
  if (!a) throw new Error(`menu único: aba ${id} não existe em abas-painel`);
  return a.rotulo;
};

/** O Início (o endereço da aba): o "Início" único do topo do menu (E1487), sem papel no endereço. */
export const HREF_VISAO_GERAL = hrefDaAba(ABAS_MORADOR, "inicio");

/** O mapa do ficheiro de destinos (docs/mockups/menu-destinos-celular.html): item → destino, telas 1 a 18. */
export const DESTINOS_DO_MAPA = {
  // 1: o Perfil, o MESMO destino da foto da faixa (E1487: um perfil só). A página abre com o bloco "Como os outros veem
  // você"; /dashboard/conta/perfil-publico deixou de ser destino e leva para lá (lib/conta/perfil-unico.ts).
  verPerfil: itemDaSecao("perfil").href,
  inicio: HREF_VISAO_GERAL, // E1487: o Início único do topo (as duas Visões gerais com ?modo= saíram)
  pedidosMoradia: hrefDaSub(ABAS_PROPRIETARIO, "interessados", "pedidos-cidade"), // 2 e 3
  meusPedidos: hrefDaSub(ABAS_MORADOR, "pedidos", "pedidos"), // 4
  minhaEstadia: hrefDaSub(ABAS_MORADOR, "estadia", "estadia"), // o conjunto da Estadia
  chamados: hrefDaSub(ABAS_MORADOR, "estadia", "solicitacoes"), // o conjunto dos Chamados
  verificacoes: HREF_MINHAS_VERIFICACOES, // 5: a tela própria (menu, tela 5); o fluxo da verificação segue em /dashboard/verificacao
  editarAnuncio: "/dashboard/imoveis/editar", // 6: a lista de escolha, sempre (Gerente, 21:40 CST de 12/12; mockup aprovado da tela 6)
  meusImoveis: hrefDaAba(ABAS_PROPRIETARIO, "anuncios"), // 7
  mensagens: hrefDaAba(ABAS_MORADOR, "mensagens"), // E1487: o grupo das mensagens e ferramentas abre pelas Mensagens
  favoritos: hrefDaSub(ABAS_MORADOR, "buscar", "favoritos"), // 8
  buscas: hrefDaSub(ABAS_MORADOR, "buscar", "buscas"), // 9
  taxasEPagamentos: HREF_TAXAS_E_PAGAMENTOS, // 10: a tela própria (menu, tela 10)
  notificacoes: itemDaSecao("notificacoes").href, // 11
  documentosEVerificacao: HREF_DOCUMENTOS_E_VERIFICACAO, // 12: a tela própria (menu, tela 12)
  dadosFiscais: HREF_DADOS_FISCAIS, // 13: a tela própria (menu, tela 13)
  anunciar: HREF_ENTRADA_ANUNCIAR, // 14: a entrada do Anuncie, que começa o cadastro direto no passo 1 (#4691)
  fale: HREF_TELA_FALE, // 15
  avalie: HREF_TELA_AVALIE, // 16
  configuracoes: HREF_TELA_CONFIGURACOES, // 17
  sair: HREF_TELA_SAIR, // 18
} as const;

export interface LacunaDoMapa {
  tela: number;
  rota: string;
  /** O que a rota mostra hoje, até a tela do mapa chegar. */
  hoje: string;
  /** O que falta para ser a tela do mapa. */
  falta: string;
}

/** As telas do mapa que ainda não existem em produção (relatadas ao Gerente; nenhuma página inventada aqui). */
export const LACUNAS_DO_MAPA: readonly LacunaDoMapa[] = [];

/**
 * Os endereços das antigas Visões gerais do menu (E1427, 12/12). E1487: saíram do menu (a troca de modo vive no
 * seletor do menu, E1487 variante A), mas um link guardado com ?modo= ainda acerta o modo ao chegar (dashboard-shell).
 */
export const ENDERECOS_ANTIGOS_DO_MODO = { morador: `${HREF_VISAO_GERAL}?modo=morador`, proprietario: `${HREF_VISAO_GERAL}?modo=proprietario` } as const;

/** O papel de um endereço antigo de Visão geral (a casca grava-o antes de abrir o Início); qualquer outro endereço: null. */
export function modoDaVisaoGeral(href: string): "tenant" | "owner" | null {
  if (href === ENDERECOS_ANTIGOS_DO_MODO.morador) return "tenant";
  if (href === ENDERECOS_ANTIGOS_DO_MODO.proprietario) return "owner";
  return null;
}

const D = DESTINOS_DO_MAPA;

const G = GRUPOS_DO_MENU;

// E1487 (v3.1 do coordenador, 14/12): os grupos de trabalho. Os NOMES dos grupos vêm da lista única
// (config/menu-por-papel.ts, GRUPOS_DO_MENU); os destinos e os nomes das folhas são os do mapa aprovado (telas 2 a 18).
// Só aparecem os grupos dos papéis da conta. Nenhum destino do menu de 12/12 se perde para quem tem o papel dele.

function minhaMoradia(c: ContaDoMenu): ItemMenuUnico {
  return {
    id: "moradia",
    rotulo: G.moradia,
    icone: "moradia",
    filhos: [
      { id: "meus-pedidos", rotulo: "Meus pedidos", href: D.meusPedidos, contador: "pedidos" },
      { id: "minha-estadia", rotulo: "A minha estadia", href: D.minhaEstadia },
      ...(c.estadiaAtiva ? [{ id: "chamados", rotulo: "Chamados", href: D.chamados }] : []),
      // §34: o nome da tela (Selos do perfil), lido da fonte única, nunca escrito à mão.
      { id: "verificacoes", rotulo: TITULO_MINHAS_VERIFICACOES, href: D.verificacoes },
      { id: "favoritos", rotulo: "Imóveis favoritos", href: D.favoritos },
      { id: "buscas", rotulo: "Buscas salvas", href: D.buscas },
    ],
  };
}

function meusImoveis(): ItemMenuUnico {
  return {
    id: "imoveis",
    rotulo: G.imoveis,
    icone: "imoveis",
    filhos: [
      { id: "pedidos-moradia", rotulo: "Pedidos de moradia", href: D.pedidosMoradia, saida: true },
      { id: "anuncios", rotulo: hrefRotulo(ABAS_PROPRIETARIO, "anuncios"), href: D.meusImoveis },
      { id: "editar-anuncio", rotulo: "Editar anúncio", href: D.editarAnuncio },
      { id: "anunciar", rotulo: "Anuncie o seu imóvel", href: D.anunciar, saida: true },
    ],
  };
}

function contratosEDinheiro(): ItemMenuUnico {
  const P = ABAS_PROPRIETARIO;
  const ganhos = sub(P, "contratos", "ganhos");
  return {
    id: "dinheiro",
    rotulo: G.dinheiro,
    icone: "dinheiro",
    filhos: [
      { id: "contratos", rotulo: "Contratos e blocos", href: hrefDaAba(P, "contratos"), contador: "contratos" as const, saida: true },
      ...(ganhos ? [{ id: "ganhos", rotulo: "Ganhos", href: ganhos.href }] : []),
      { id: "recibos", rotulo: "Recibos e documentos", href: hrefDaSub(P, "contratos", "recibos"), saida: true },
    ],
  };
}

function mensagensEFerramentas(c: ContaDoMenu): ItemMenuUnico {
  return {
    id: "mensagens-ferramentas",
    rotulo: G.mensagensEFerramentas,
    icone: "mensagens",
    filhos: [
      { id: "mensagens", rotulo: hrefRotulo(ABAS_MORADOR, "mensagens"), href: D.mensagens, contador: "mensagens" },
      { id: "todas-as-ferramentas", rotulo: "Todas as ferramentas", href: "/dashboard/ferramentas" },
      { id: "simulador", rotulo: "Simulador do imóvel", href: "/dashboard/simulador" },
      ...(c.imoveisAtivos >= MIN_IMOVEIS_ANALISE_CARTEIRA ? [{ id: "carteira", rotulo: "Análise da carteira", href: "/dashboard/carteira" }] : []),
      { id: "agenda", rotulo: "Agenda e calendário", href: "/dashboard/agenda" },
      ...(c.indicacoes ? [{ id: "indicacoes", rotulo: "Programa de indicação", href: "/dashboard/indicacoes" }] : []),
    ],
  };
}

// O nome da página da Conta que a folha abre (secoes.ts, a fonte única; o mesmo da lista da Conta).
const nomeDaPagina = (id: SecaoConta): string => itemDaSecao(id).rotuloMenu ?? itemDaSecao(id).rotulo;

// A Conta do mockup aprovado (telas 10 a 13): a ordem do mockup, o nome da página que cada folha abre (Gerente, respostas
// de 12/12 às dúvidas 7–11) e as rotas do mapa. Três destas telas ainda não existem
// em produção (LACUNAS_DO_MAPA): a rota abre, até lá, a seção da Conta que faz o papel (apelidos em conta/secoes.ts).
// E1487: as Configurações (tela 17) entram na Conta (a v3.1 fecha com Conta, Ajuda e Sair).
function conta(): ItemMenuUnico {
  return {
    id: "conta",
    rotulo: G.conta,
    icone: "conta",
    filhos: [
      // Menu, tela 10: a página própria (Taxas e pagamentos), com o nome dela.
      { id: "taxas-e-pagamentos", rotulo: TITULO_TAXAS_E_PAGAMENTOS, href: D.taxasEPagamentos, saida: true },
      { id: "notificacoes", rotulo: nomeDaPagina("notificacoes"), href: D.notificacoes, contador: "avisos", saida: true },
      // Menu, tela 12: a página própria (Documentos e verificação), com o nome dela.
      { id: "documentos-e-verificacao", rotulo: TITULO_DOCUMENTOS_E_VERIFICACAO, href: D.documentosEVerificacao },
      // Menu, tela 13: a página própria (Dados fiscais), com o nome dela.
      { id: "dados-fiscais", rotulo: TITULO_DADOS_FISCAIS, href: D.dadosFiscais },
      { id: "configuracoes", rotulo: TITULO_CONFIGURACOES, href: D.configuracoes },
    ],
  };
}

// E1487: a Ajuda da v3.1 junta o Fale com a Viva e o Avalie o aplicativo (telas 15 e 16). A Ajuda da Conta
// (/dashboard/conta/ajuda) continua fora do menu, como no E1427: a ajuda do menu é o Fale com a Viva (t745).
function ajuda(): ItemMenuUnico {
  return {
    id: "ajuda",
    rotulo: G.ajuda,
    icone: "ajuda",
    filhos: [
      { id: "fale", rotulo: "Fale com a Viva", href: D.fale, saida: true },
      { id: "avaliar", rotulo: "Avalie o aplicativo", href: D.avalie, saida: true },
    ],
  };
}

function trabalhoDoAvaliador(): ItemMenuUnico {
  return {
    id: "avaliador",
    rotulo: G.avaliador,
    icone: "avaliador",
    filhos: ["pedidos", "agenda", "ganhos"].map((id) => {
      const a = ABAS_PARCEIRO.find((x) => x.id === id)!;
      return { id: `avaliador-${id}`, rotulo: a.rotulo, href: a.href };
    }),
  };
}

/**
 * O menu da conta com sessão (E1487, v3.1): a mesma lista no celular e no computador. Início único; Minha moradia; os
 * grupos do proprietário (Meus imóveis, Contratos e dinheiro); Mensagens e Ferramentas; o do avaliador; a porta da
 * equipe; Conta e Ajuda; Sair por fim. Sem "Ver como" e sem ?modo=. A conta sem imóvel anuncia pelo convite do seletor
 * ("Anunciar meu imóvel"), a ÚNICA entrada de anunciar do painel (SM-4, coordenador 15/12).
 */
export function menuUnico(c: ContaDoMenu): MenuUnico {
  const itens: ItemMenuUnico[] = [
    { id: "inicio", rotulo: G.inicio, icone: "inicio", href: D.inicio },
    minhaMoradia(c),
    ...(c.proprietario ? [meusImoveis(), contratosEDinheiro()] : []),
    mensagensEFerramentas(c),
    ...(c.avaliador ? [trabalhoDoAvaliador()] : []),
    ...(c.equipe ? [{ id: "equipe", rotulo: "Área da equipe", icone: "equipe" as const, href: "/admin" }] : []),
    conta(),
    ajuda(),
  ];
  const sair: ItemMenuUnico = { id: "sair", rotulo: G.sair, icone: "sair", href: D.sair };
  if (!c.modo) return { perfil: D.verPerfil, itens, sair, versao: VERSAO_DA_VIVA };
  const modo = modoDoMenu(c);
  const doModo = itens
    .filter((i) => grupoNoModo(GRUPO_DO_ITEM[i.id] ?? "inicio", modo))
    // O Início do modo: o do parceiro é o topo do painel dele; os outros, o Início único.
    .map((i) => (i.id === "inicio" ? { ...i, href: INICIO_DO_MODO[modo] } : i));
  return { perfil: D.verPerfil, itens: doModo, sair, versao: VERSAO_DA_VIVA, seletor: seletorDeModo(c, modo, c.aguardando) };
}

/**
 * ESTACIONADO (SM-4, coordenador 15/12): o item solto "Anuncie o seu imóvel" que a conta sem imóvel via na lista, ao lado
 * do convite do seletor. Fica guardado, fora da lista: uma entrada só para anunciar. Não apagar.
 */
export const ANUNCIE_ESTACIONADO: ItemMenuUnico = { id: "anunciar", rotulo: "Anuncie o seu imóvel", icone: "anunciar", href: D.anunciar, saida: true };

/** O grupo de cada item do menu (as chaves de GRUPOS_DO_MENU). A porta da equipe é comum (o Início). */
const GRUPO_DO_ITEM: Partial<Record<string, keyof typeof GRUPOS_DO_MENU>> = {
  inicio: "inicio",
  moradia: "moradia",
  imoveis: "imoveis",
  dinheiro: "dinheiro",
  "mensagens-ferramentas": "mensagensEFerramentas",
  avaliador: "avaliador",
  conta: "conta",
  ajuda: "ajuda",
};

/** O Início de cada modo (para onde a troca leva). */
export const INICIO_DO_MODO: Record<ModoDoMenu, string> = {
  morador: HREF_VISAO_GERAL,
  proprietario: HREF_VISAO_GERAL,
  parceiro: ABAS_PARCEIRO.find((a) => a.id === "inicio")!.href.split("#")[0],
};

/** O modo que o menu usa: o pedido, se a conta tem esse papel; senão, morador (toda a conta mora). */
export function modoDoMenu(c: ContaDoMenu): ModoDoMenu {
  if (c.modo === "proprietario" && c.proprietario) return "proprietario";
  if (c.modo === "parceiro" && c.avaliador) return "parceiro";
  return "morador";
}

/** A porta do cadastro no seletor, para a conta sem imóvel (decisão do Daniel, 15/12). */
export const ANUNCIAR_DO_SELETOR = { rotulo: "Anunciar meu imóvel", href: "/dashboard/imoveis/novo" } as const;

/** O convite em duas linhas: a primeira palavra e o resto ("Anunciar" / "meu imóvel"). */
export function linhasDoConvite(rotulo: string): string[] {
  const i = rotulo.indexOf(" ");
  return i < 0 ? [rotulo] : [rotulo.slice(0, i), rotulo.slice(i + 1)];
}

/** As linhas de apoio do seletor (mockup A; a do avaliador segue o mesmo molde). */
export const DICAS_DO_MODO: Record<ModoDoMenu, string> = {
  morador: "Vendo a Viva como quem procura onde morar.",
  proprietario: "Vendo a Viva como quem anuncia e recebe.",
  parceiro: "Vendo a Viva como quem avalia imóveis.",
};

/** O seletor de modo (mockup A): Morador, Proprietário (ou "Anunciar meu imóvel") e, com a parceria aprovada, Avaliador. */
export function seletorDeModo(c: ContaDoMenu, modo: ModoDoMenu = modoDoMenu(c), aguardando?: AguardandoPorPapel | null): SeletorDeModo {
  const base: OpcaoDoSeletor[] = [{ papel: "morador", rotulo: "Morador", icone: "casa", ativo: modo === "morador" }];
  if (c.proprietario) base.push({ papel: "proprietario", rotulo: "Proprietário", icone: "chave", ativo: modo === "proprietario" });
  if (c.avaliador) base.push({ papel: "parceiro", rotulo: "Avaliador", icone: "avaliador", ativo: modo === "parceiro" });
  // O ponto só no papel inativo, e só com a nota do que aguarda (a mesma fonte do sino): nunca um ponto sem número.
  const notas: string[] = [];
  const opcoes = base.map((o) => {
    const nota = o.ativo ? null : notaDoPapelInativo(o.papel, aguardando);
    if (!nota) return o;
    notas.push(nota);
    return { ...o, ponto: true };
  });
  return { opcoes, anunciar: c.proprietario ? null : { ...ANUNCIAR_DO_SELETOR }, dica: DICAS_DO_MODO[modo], notas, pilula: mostraSeletorDeModo(c) };
}

/** O endereço sem a consulta, a âncora e a barra final. */
const caminhoDe = (href: string): string => href.split(/[?#]/)[0].replace(/\/+$/, "") || "/";

/**
 * Cura da casca da Conta (SEQ, ponto 3): o "ativo" é do menu. O item da tela atual, lido do endereço da página: o destino
 * direto (grupo null) ou a folha e o grupo dela. Dois destinos com o mesmo endereço: vale o primeiro, na ordem do menu.
 * Uma página fora do menu: null. Vale para todo o menu, não só para a Conta. PURO.
 */
export function itemAtualDoMenu(menu: { itens: readonly ItemMenuUnico[]; sair?: ItemMenuUnico | null }, pathname: string): { grupo: string | null; id: string } | null {
  const alvo = caminhoDe(pathname);
  for (const i of [...menu.itens, ...(menu.sair ? [menu.sair] : [])]) {
    if (i.href && caminhoDe(i.href) === alvo) return { grupo: null, id: i.id };
    const f = (i.filhos ?? []).find((x) => caminhoDe(x.href) === alvo);
    if (f) return { grupo: i.id, id: f.id };
  }
  return null;
}

/** Cura da casca da Conta (SEQ, ponto 3): a página atual é o Perfil do cartão do topo do menu (o cartão vem marcado). PURO. */
export function ehPerfilAtual(menu: { perfil: string }, pathname: string): boolean {
  return caminhoDe(pathname) === caminhoDe(menu.perfil);
}

/** O menu de quem não entrou, com "Entrar ou criar conta" embaixo (o mockup de 12/12 não o redesenha: muda só o estilo). */
export const MENU_VISITANTE: readonly ItemMenuUnico[] = [
  { id: "v-buscar", rotulo: "Buscar imóveis", icone: "buscar", href: "/buscar" },
  { id: "v-pedir", rotulo: "Pedir moradia", icone: "pedir", href: "/pedidos/novo", descricao: "Publique o que procura" },
  { id: "v-proprietarios", rotulo: "Para proprietários", icone: "proprietarios", href: "/para-proprietarios" },
  { id: "v-avaliadores", rotulo: "Para avaliadores", icone: "avaliadores", href: "/parceiros/avaliadores" },
  { id: "v-como", rotulo: "Como funciona", icone: "comoFunciona", href: "/como-funciona" },
  { id: "v-ajuda", rotulo: G.ajuda, icone: "ajuda", href: "/ajuda" },
];
/** Entrar e criar conta são a mesma página (/auth): um botão só, com o nome da aba "Entrar" da barra de hoje. */
export const ENTRAR_VISITANTE = { rotulo: "Entrar ou criar conta", href: "/auth" } as const;

/** Todos os destinos de um menu, na ordem (grupos abertos). O cartão do Perfil fica de fora: é o topo do painel. */
export function destinosDoMenu(m: MenuUnico): string[] {
  return m.itens.flatMap((i) => (i.filhos ? i.filhos.map((f) => f.href) : i.href ? [i.href] : []));
}

/** Um endereço fora do site (a loja do aplicativo): abre noutra aba. */
export const ehExterno = (href: string): boolean => /^https?:\/\//.test(href);

/** Os destinos da faixa de cima (fora do menu): o sino e a foto. */
export const FAIXA = { sino: HREF_SINO, foto: itemDaSecao("perfil").href } as const;

/** Endereços que o menu NUNCA leva: E1368 (serviços de parceiros escondidos) e E1375 (plano gestor). */
export const FORA_DO_MENU: readonly RegExp[] = [/^\/dashboard\/servicos(?:[/?#]|$)/, /^\/parceiros\/(?!avaliadores(?:[/?#]|$)|ativar(?:[/?#]|$))/, /^\/plano-gestor/, /#carteiras$/, /^\/dashboard\/assinatura/];

export { SECOES_CONTA };

/**
 * A linha do cartão do topo do painel ("Ver perfil · <papéis>"): o que a conta é, do trabalho para a moradia. Sem saber
 * o género da pessoa, o masculino genérico da casa (o mesmo de ROTULO_PAPEL).
 */
export function linhaDosPapeis(c: ContaDoMenu): string {
  const lista = [c.equipe && "Equipe", c.proprietario && "Proprietário", c.avaliador && "Avaliador", c.morador && "morador"].filter(Boolean) as string[];
  if (!lista.length) return G.conta;
  const [primeiro, ...resto] = lista;
  const nome = primeiro.charAt(0).toUpperCase() + primeiro.slice(1);
  if (!resto.length) return nome;
  return `${[nome, ...resto.slice(0, -1).map((r) => r.toLowerCase())].join(", ")} e ${resto[resto.length - 1].toLowerCase()}`;
}

/**
 * O nome da tela na faixa: o da aba (E1421, "aba = cabeçalho = título"). O Início do painel chama-se "Início" na barra e
 * no menu, por isso também na faixa (o cabeçalho antigo do app dizia "Painel"). O resto, o título que a casca já calcula.
 */
export function tituloDaFaixa(pathname: string, tituloDaCasca: string, ancora?: string | null): string {
  const p = pathname.replace(/\/+$/, "") || "/";
  if (p === HREF_VISAO_GERAL) return ABAS_MORADOR.find((a) => a.id === "inicio")!.rotulo;
  // O painel do parceiro é uma página só com seções-âncora (Início · Pedidos · Agenda · Ganhos): a faixa diz o nome da
  // aba acesa na barra, como no mockup aprovado (avaliador: "Início" ao abrir) — nunca o "Viva Nomads" genérico.
  const daPagina = ABAS_PARCEIRO.filter((a) => a.href.split("#")[0] === p);
  if (daPagina.length) return (daPagina.find((a) => a.href.split("#")[1] === ancora) ?? daPagina[0]).rotulo;
  return tituloDaCasca;
}
