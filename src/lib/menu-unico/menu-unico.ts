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

  Fica como antes: fora do menu os serviços de parceiros escondidos (E1368) e o plano gestor (E1375); a equipe vê a
  porta "Área da equipe"; o avaliador mantém o seu grupo (o mockup não o desenha).
*/
import { ABAS_MORADOR, ABAS_PARCEIRO, ABAS_PROPRIETARIO, HREF_SINO, type AbaPainel } from "../../config/abas-painel.ts";
import { SECOES_CONTA, itemDaSecao, type SecaoConta } from "../conta/secoes.ts";
import { MIN_IMOVEIS_ANALISE_CARTEIRA } from "../cobranca/regra.ts";
import { HREF_TELA_AVALIE, HREF_TELA_CONFIGURACOES, HREF_TELA_FALE, HREF_TELA_SAIR } from "./telas-do-fim.ts";
import { HREF_MINHAS_VERIFICACOES } from "../verificacoes/minhas-verificacoes.ts";
import { HREF_ENTRADA_ANUNCIAR } from "../anuncio/entrada-anunciar.ts";

export type IconeMenuUnico =
  | "pedidosMoradia" | "ferramentas" | "editar" | "imoveis" | "favoritos" | "buscas" | "conta" | "anunciar" | "fale"
  | "avaliar" | "configuracoes" | "avaliador" | "equipe" | "sair" | "buscar" | "pedir" | "proprietarios" | "avaliadores"
  | "comoFunciona" | "ajuda";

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
}

export interface MenuUnico {
  /** O cartão do topo do painel (foto, nome, "Ver perfil"): leva ao Perfil. */
  perfil: string;
  /** A lista plana, na ordem do mockup (os grupos abrem por dentro). */
  itens: ItemMenuUnico[];
  sair: ItemMenuUnico;
  /** A versão, centrada no fim do painel. */
  versao: string;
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

/** O Início (o endereço da aba; no menu, cada Visão geral leva-o com o papel: DESTINOS_DO_MAPA). */
export const HREF_VISAO_GERAL = hrefDaAba(ABAS_MORADOR, "inicio");

/** O mapa do ficheiro de destinos (docs/mockups/menu-destinos-celular.html): item → destino, telas 1 a 18. */
export const DESTINOS_DO_MAPA = {
  verPerfil: "/dashboard/conta/perfil-publico", // 1: o perfil como os outros o veem
  pedidosMoradia: hrefDaSub(ABAS_PROPRIETARIO, "interessados", "pedidos-cidade"), // 2 e 3
  moradorVisaoGeral: `${HREF_VISAO_GERAL}?modo=morador`, // o Início do morador
  meusPedidos: hrefDaSub(ABAS_MORADOR, "pedidos", "pedidos"), // 4
  minhaEstadia: hrefDaSub(ABAS_MORADOR, "estadia", "estadia"), // o conjunto da Estadia
  chamados: hrefDaSub(ABAS_MORADOR, "estadia", "solicitacoes"), // o conjunto dos Chamados
  verificacoes: HREF_MINHAS_VERIFICACOES, // 5: a tela própria (menu, tela 5); o fluxo da verificação segue em /dashboard/verificacao
  proprietarioVisaoGeral: `${HREF_VISAO_GERAL}?modo=proprietario`, // o Início do proprietário
  editarAnuncio: "/dashboard/imoveis/editar", // 6: a lista de escolha, sempre (Gerente, 21:40 CST de 12/12; mockup aprovado da tela 6)
  meusImoveis: hrefDaAba(ABAS_PROPRIETARIO, "anuncios"), // 7
  favoritos: hrefDaSub(ABAS_MORADOR, "buscar", "favoritos"), // 8
  buscas: hrefDaSub(ABAS_MORADOR, "buscar", "buscas"), // 9
  taxasEPagamentos: "/dashboard/conta/taxas-e-pagamentos", // 10 (lacuna)
  notificacoes: itemDaSecao("notificacoes").href, // 11
  documentosEVerificacao: "/dashboard/conta/documentos-e-verificacao", // 12 (lacuna)
  dadosFiscais: "/dashboard/conta/dados-fiscais", // 13 (lacuna)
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
export const LACUNAS_DO_MAPA: readonly LacunaDoMapa[] = [
  { tela: 10, rota: DESTINOS_DO_MAPA.taxasEPagamentos, hoje: "a seção Pagamentos da Conta (o plano e para onde vai o valor)", falta: "o cartão das taxas, a última taxa por contrato e o extrato" },
  { tela: 12, rota: DESTINOS_DO_MAPA.documentosEVerificacao, hoje: "a seção Segurança e verificações da Conta", falta: "os documentos de cada casa, com o estado (em dia, falta enviar)" },
  { tela: 13, rota: DESTINOS_DO_MAPA.dadosFiscais, hoje: "a seção Dados da Conta (nome, contato e documento)", falta: "o tipo (pessoa física ou jurídica) e o endereço fiscal do recibo" },
];

/** O papel de uma Visão geral do menu (a casca grava-o antes de abrir o Início); qualquer outro endereço: null. */
export function modoDaVisaoGeral(href: string): "tenant" | "owner" | null {
  if (href === DESTINOS_DO_MAPA.moradorVisaoGeral) return "tenant";
  if (href === DESTINOS_DO_MAPA.proprietarioVisaoGeral) return "owner";
  return null;
}

const D = DESTINOS_DO_MAPA;

function ferramentasDoMorador(c: ContaDoMenu): ItemMenuUnico {
  return {
    id: "ferramentas-morador",
    rotulo: "Ferramentas do morador",
    icone: "ferramentas",
    filhos: [
      { id: "morador-visao-geral", rotulo: "Visão geral", href: D.moradorVisaoGeral },
      { id: "meus-pedidos", rotulo: "Meus pedidos", href: D.meusPedidos, contador: "pedidos" },
      { id: "minha-estadia", rotulo: "A minha estadia", href: D.minhaEstadia },
      ...(c.estadiaAtiva ? [{ id: "chamados", rotulo: "Chamados", href: D.chamados }] : []),
      { id: "verificacoes", rotulo: "As minhas verificações", href: D.verificacoes },
    ],
  };
}

function ferramentasDoProprietario(c: ContaDoMenu): ItemMenuUnico {
  const P = ABAS_PROPRIETARIO;
  const ganhos = sub(P, "contratos", "ganhos");
  return {
    id: "ferramentas-proprietario",
    rotulo: "Ferramentas do proprietário",
    icone: "ferramentas",
    filhos: [
      { id: "proprietario-visao-geral", rotulo: "Visão geral", href: D.proprietarioVisaoGeral },
      { id: "todas-as-ferramentas", rotulo: "Todas as ferramentas", href: "/dashboard/ferramentas" },
      ...(ganhos ? [{ id: "ganhos", rotulo: "Ganhos", href: ganhos.href }] : []),
      { id: "simulador", rotulo: "Simulador do imóvel", href: "/dashboard/simulador" },
      ...(c.imoveisAtivos >= MIN_IMOVEIS_ANALISE_CARTEIRA ? [{ id: "carteira", rotulo: "Análise da carteira", href: "/dashboard/carteira" }] : []),
      { id: "contratos", rotulo: "Contratos e blocos", href: hrefDaAba(P, "contratos"), contador: "contratos" as const, saida: true },
      { id: "recibos", rotulo: "Recibos e documentos", href: hrefDaSub(P, "contratos", "recibos"), saida: true },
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
function conta(): ItemMenuUnico {
  return {
    id: "conta",
    rotulo: "Conta",
    icone: "conta",
    filhos: [
      { id: "taxas-e-pagamentos", rotulo: nomeDaPagina("pagamentos"), href: D.taxasEPagamentos, saida: true },
      { id: "notificacoes", rotulo: nomeDaPagina("notificacoes"), href: D.notificacoes, contador: "avisos", saida: true },
      { id: "documentos-e-verificacao", rotulo: nomeDaPagina("seguranca"), href: D.documentosEVerificacao },
      { id: "dados-fiscais", rotulo: nomeDaPagina("dados"), href: D.dadosFiscais },
    ],
  };
}

function trabalhoDoAvaliador(): ItemMenuUnico {
  return {
    id: "avaliador",
    rotulo: "Meu trabalho de avaliador",
    icone: "avaliador",
    filhos: ["pedidos", "agenda", "ganhos"].map((id) => {
      const a = ABAS_PARCEIRO.find((x) => x.id === id)!;
      return { id: `avaliador-${id}`, rotulo: a.rotulo, href: a.href };
    }),
  };
}

/** O menu da conta com sessão: a lista do mockup (12/12), a mesma no celular e no computador. */
export function menuUnico(c: ContaDoMenu): MenuUnico {
  const itens: ItemMenuUnico[] = [
    { id: "pedidos-moradia", rotulo: "Pedidos de moradia", icone: "pedidosMoradia", href: D.pedidosMoradia, saida: true },
    ferramentasDoMorador(c),
    ferramentasDoProprietario(c),
    ...(c.proprietario
      ? [
          { id: "editar-anuncio", rotulo: "Editar anúncio", icone: "editar" as const, href: D.editarAnuncio },
          { id: "meus-imoveis", rotulo: "Meus imóveis", icone: "imoveis" as const, href: D.meusImoveis },
        ]
      : []),
    { id: "favoritos", rotulo: "Imóveis favoritos", icone: "favoritos", href: D.favoritos },
    { id: "buscas", rotulo: "Buscas salvas", icone: "buscas", href: D.buscas },
    ...(c.avaliador ? [trabalhoDoAvaliador()] : []),
    ...(c.equipe ? [{ id: "equipe", rotulo: "Área da equipe", icone: "equipe" as const, href: "/admin" }] : []),
    conta(),
    { id: "anunciar", rotulo: "Anuncie o seu imóvel", icone: "anunciar", href: D.anunciar, saida: true },
    { id: "fale", rotulo: "Fale com a Viva", icone: "fale", href: D.fale, saida: true },
    { id: "avaliar", rotulo: "Avalie o aplicativo", icone: "avaliar", href: D.avalie, saida: true },
    { id: "configuracoes", rotulo: "Configurações", icone: "configuracoes", href: D.configuracoes },
  ];
  return { perfil: D.verPerfil, itens, sair: { id: "sair", rotulo: "Sair", icone: "sair", href: D.sair }, versao: VERSAO_DA_VIVA };
}

/** O menu de quem não entrou, com "Entrar ou criar conta" embaixo (o mockup de 12/12 não o redesenha: muda só o estilo). */
export const MENU_VISITANTE: readonly ItemMenuUnico[] = [
  { id: "v-buscar", rotulo: "Buscar imóveis", icone: "buscar", href: "/buscar" },
  { id: "v-pedir", rotulo: "Pedir moradia", icone: "pedir", href: "/pedidos/novo", descricao: "Publique o que procura" },
  { id: "v-proprietarios", rotulo: "Para proprietários", icone: "proprietarios", href: "/para-proprietarios" },
  { id: "v-avaliadores", rotulo: "Para avaliadores", icone: "avaliadores", href: "/parceiros/avaliadores" },
  { id: "v-como", rotulo: "Como funciona", icone: "comoFunciona", href: "/como-funciona" },
  { id: "v-ajuda", rotulo: "Ajuda", icone: "ajuda", href: "/ajuda" },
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
  if (!lista.length) return "Conta";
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
