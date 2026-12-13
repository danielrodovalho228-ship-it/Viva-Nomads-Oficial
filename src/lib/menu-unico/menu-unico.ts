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
  Os NOMES são os do mockup (substituem, só no menu, os da fonte única do E1421). Cada nome leva a uma página que já
  existe: nenhum destino inventado. A tabela nome → página está no PR #4618.

  Fica como antes: fora do menu os serviços de parceiros escondidos (E1368) e o plano gestor (E1375); a equipe vê a
  porta "Área da equipe"; o avaliador mantém o seu grupo (o mockup não o desenha).
*/
import { ABAS_MORADOR, ABAS_PARCEIRO, ABAS_PROPRIETARIO, HREF_SINO, type AbaPainel } from "../../config/abas-painel.ts";
import { SECOES_CONTA, itemDaSecao } from "../conta/secoes.ts";
import { MIN_IMOVEIS_ANALISE_CARTEIRA } from "../cobranca/regra.ts";
import { HREF_FALE_COM_A_VIVA } from "../ajuda/rotas.ts";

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
  acao?: "sair";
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
  /** O anúncio do dono quando ele tem UM só: "Editar anúncio" abre o editor dele. Com vários (ou sem leitura), o item sai. */
  anuncioUnico?: string | null;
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

/** A loja do aplicativo (a mesma da faixa "Abrir no app", components/app/links-do-app.tsx). */
export const HREF_AVALIE_O_APLICATIVO = "https://play.google.com/store/apps/details?id=br.com.vivanomads.app";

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

/** O Início (a mesma página nos dois grupos: abre o Início do papel ativo; não há endereço próprio de cada Início). */
export const HREF_VISAO_GERAL = hrefDaAba(ABAS_MORADOR, "inicio");

function ferramentasDoMorador(c: ContaDoMenu): ItemMenuUnico {
  const M = ABAS_MORADOR;
  return {
    id: "ferramentas-morador",
    rotulo: "Ferramentas do morador",
    icone: "ferramentas",
    filhos: [
      { id: "morador-visao-geral", rotulo: "Visão geral", href: HREF_VISAO_GERAL },
      { id: "meus-pedidos", rotulo: "Meus pedidos", href: hrefDaSub(M, "pedidos", "pedidos"), contador: "pedidos" },
      { id: "minha-estadia", rotulo: "A minha estadia", href: hrefDaSub(M, "estadia", "estadia") },
      ...(c.estadiaAtiva ? [{ id: "chamados", rotulo: "Chamados", href: hrefDaSub(M, "estadia", "solicitacoes") }] : []),
      { id: "verificacoes", rotulo: "As minhas verificações", href: "/dashboard/verificacao?como=inquilino" },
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
      { id: "proprietario-visao-geral", rotulo: "Visão geral", href: HREF_VISAO_GERAL },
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

// A Conta do mockup (12/12): quatro folhas na ordem dele; o nome de cada uma é o da página que abre (fonte única,
// secoes.ts; E85: um destino, um nome), não o rótulo do mockup ("Assinaturas e pagamentos", "Documentos e
// verificação", "Dados fiscais"), que diria outra coisa do que a página tem.
function conta(): ItemMenuUnico {
  return {
    id: "conta",
    rotulo: "Conta",
    icone: "conta",
    filhos: [
      { id: "pagamentos", rotulo: itemDaSecao("pagamentos").rotulo, href: itemDaSecao("pagamentos").href, saida: true },
      { id: "notificacoes", rotulo: itemDaSecao("notificacoes").rotulo, href: itemDaSecao("notificacoes").href, contador: "avisos", saida: true },
      { id: "seguranca", rotulo: itemDaSecao("seguranca").rotulo, href: itemDaSecao("seguranca").href },
      { id: "dados", rotulo: itemDaSecao("dados").rotulo, href: itemDaSecao("dados").href },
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
    { id: "pedidos-moradia", rotulo: "Pedidos de moradia", icone: "pedidosMoradia", href: hrefDaSub(ABAS_PROPRIETARIO, "interessados", "pedidos-cidade"), saida: true },
    ferramentasDoMorador(c),
    ferramentasDoProprietario(c),
    ...(c.proprietario && c.anuncioUnico ? [{ id: "editar-anuncio", rotulo: "Editar anúncio", icone: "editar" as const, href: `/dashboard/imoveis/${c.anuncioUnico}/editar` }] : []),
    ...(c.proprietario ? [{ id: "meus-imoveis", rotulo: "Meus imóveis", icone: "imoveis" as const, href: hrefDaAba(ABAS_PROPRIETARIO, "anuncios") }] : []),
    { id: "favoritos", rotulo: "Imóveis favoritos", icone: "favoritos", href: hrefDaSub(ABAS_MORADOR, "buscar", "favoritos") },
    { id: "buscas", rotulo: "Buscas salvas", icone: "buscas", href: hrefDaSub(ABAS_MORADOR, "buscar", "buscas") },
    ...(c.avaliador ? [trabalhoDoAvaliador()] : []),
    ...(c.equipe ? [{ id: "equipe", rotulo: "Área da equipe", icone: "equipe" as const, href: "/admin" }] : []),
    conta(),
    { id: "anunciar", rotulo: "Anuncie o seu imóvel", icone: "anunciar", href: "/dashboard/imoveis/novo", saida: true },
    { id: "fale", rotulo: "Fale com a Viva", icone: "fale", href: HREF_FALE_COM_A_VIVA, saida: true },
    { id: "avaliar", rotulo: "Avalie o aplicativo", icone: "avaliar", href: HREF_AVALIE_O_APLICATIVO, saida: true },
    { id: "configuracoes", rotulo: "Configurações", icone: "configuracoes", href: "/dashboard/conta" },
  ];
  return { perfil: itemDaSecao("perfil").href, itens, sair: { id: "sair", rotulo: "Sair", icone: "sair", acao: "sair" }, versao: VERSAO_DA_VIVA };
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
