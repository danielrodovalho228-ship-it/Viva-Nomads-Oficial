/*
  E1427 — o MENU ÚNICO (v3.1 do coordenador, forma aprovada pelo Daniel em 11/12 sobre os prints do Furnished Finder).
  PURO (node --test). A mesma lista serve o celular e o computador: um menu só, que abre pela direita no ≡.

  - Sem troca de modo ("Ver como" saiu): o menu mostra de uma vez tudo o que a conta tem. Quem é morador e proprietário
    vê "Minha moradia" e os grupos do proprietário no mesmo menu. A barra de baixo segue a área da tela aberta (a regra
    do papel ativo, lib/papel/papel-ativo.ts) e não muda aqui.
  - Os nomes vêm da fonte única: as abas e subabas do painel (config/abas-painel.ts, o E1421 unificou-os) e as seções
    da Conta (lib/conta/secoes.ts). Só os nomes dos GRUPOS (Minha moradia, Meus imóveis…) são do menu, porque não são
    destino de nada.
  - Cada destino aparece num só lugar do menu (a trava confere em todas as pessoas do ensaio).
  - Fora do menu, de propósito: os serviços de parceiros escondidos (E1368: /dashboard/servicos e as páginas
    /parceiros/* que a flag esconde) e o plano gestor (E1375: /plano-gestor, /precos#carteiras, /dashboard/assinatura).
    A equipe vê só a porta "Área da equipe" (o admin mantém a sua estrutura, config/menu-admin.ts).
*/
import { ABAS_MORADOR, ABAS_PARCEIRO, ABAS_PROPRIETARIO, HREF_AJUDA_CONTA, HREF_SINO, type AbaPainel, type ItemAba } from "../../config/abas-painel.ts";
import { SECOES_CONTA, itemDaSecao, type SecaoConta } from "../conta/secoes.ts";
import { MIN_IMOVEIS_ANALISE_CARTEIRA } from "../cobranca/regra.ts";

export type IconeMenuUnico =
  | "inicio" | "moradia" | "imoveis" | "dinheiro" | "avaliador" | "mensagens" | "ferramentas" | "anunciar" | "conta"
  | "ajuda" | "equipe" | "sair" | "buscar" | "pedir" | "proprietarios" | "avaliadores" | "comoFunciona";

/** Chave do número ao lado de uma folha (o mesmo contador da barra e do sino). */
export type ContadorMenu = "mensagens" | "interessados" | "avisos" | "propostas" | "pedidos" | "contratos";

export interface FolhaMenu {
  id: string;
  rotulo: string;
  href: string;
  contador?: ContadorMenu;
}

export interface ItemMenuUnico {
  id: string;
  rotulo: string;
  icone: IconeMenuUnico;
  /** Linha de apoio debaixo do nome (só nos grupos e nas portas que precisam de explicação). */
  descricao?: string;
  /** Folha direta (sem grupo). */
  href?: string;
  /** Grupo que abre no sítio (acordeão). */
  filhos?: FolhaMenu[];
  contador?: ContadorMenu;
  acao?: "sair";
}

/** O que a conta tem (conta única: todo usuário pode morar; proprietário = já anunciou; avaliador = parceria aprovada). */
export interface ContaDoMenu {
  morador: boolean;
  proprietario: boolean;
  avaliador: boolean;
  equipe: boolean;
  /** Estadia ativa: revela "Solicitações" (como no menu de hoje). */
  estadiaAtiva: boolean;
  /** Imóveis ativos do dono: a "Análise da carteira" abre a partir de MIN_IMOVEIS_ANALISE_CARTEIRA. */
  imoveisAtivos: number;
  /** A chave do programa de indicação (lib/flags.ts, PROGRAMA_INDICACAO). */
  indicacoes: boolean;
}

export interface MenuUnico {
  /** O cartão do topo do painel (foto, nome, "Ver perfil"): leva ao Perfil. */
  perfil: string;
  /** Trabalho: o que a pessoa faz na Viva. */
  trabalho: ItemMenuUnico[];
  /** A pessoa: Conta e Ajuda. */
  pessoal: ItemMenuUnico[];
  sair: ItemMenuUnico;
}

const sub = (abas: readonly AbaPainel[], aba: string, id: string): ItemAba => {
  const item = abas.find((a) => a.id === aba)?.subabas?.find((s) => s.id === id);
  if (!item) throw new Error(`menu único: subaba ${aba}/${id} não existe em abas-painel`);
  return item;
};
const aba = (abas: readonly AbaPainel[], id: string): AbaPainel => {
  const item = abas.find((a) => a.id === id);
  if (!item) throw new Error(`menu único: aba ${id} não existe em abas-painel`);
  return item;
};
const folha = (i: { id: string; rotulo: string; href: string }, contador?: ContadorMenu): FolhaMenu => ({ id: i.id, rotulo: i.rotulo, href: i.href, ...(contador ? { contador } : {}) });

/** Páginas fora das abas: o nome é o título da página (o H1 dela). */
export const PAGINAS_FORA_DAS_ABAS = {
  publicarPedido: { id: "publicar-pedido", rotulo: "Publicar pedido de moradia", href: "/pedidos/novo" },
  anunciarOutro: { id: "anunciar-outro", rotulo: "Anunciar outro imóvel", href: "/dashboard/imoveis/novo" },
  anunciar: { id: "anunciar", rotulo: "Anunciar meu imóvel", href: "/dashboard/imoveis/novo" },
  agenda: { id: "agenda", rotulo: "Agenda", href: "/dashboard/agenda" },
  simulador: { id: "simulador", rotulo: "Simulador do imóvel", href: "/dashboard/simulador" },
  carteira: { id: "carteira", rotulo: "Análise da carteira", href: "/dashboard/carteira" },
  indicacoes: { id: "indicacoes", rotulo: "Programa de indicação", href: "/dashboard/indicacoes" },
  equipe: { id: "equipe", rotulo: "Área da equipe", href: "/admin" },
} as const;

/** A ordem da Conta no menu (v3.1): Perfil, Como você usa a Viva, Dados, Privacidade, Segurança, Notificações, Pagamentos, Avaliações. */
export const ORDEM_CONTA: readonly SecaoConta[] = ["perfil", "papeis", "dados", "privacidade", "seguranca", "notificacoes", "pagamentos", "avaliacoes"];

function minhaMoradia(c: ContaDoMenu): ItemMenuUnico {
  const M = ABAS_MORADOR;
  const filhos: FolhaMenu[] = [
    folha({ ...sub(M, "buscar", "buscar"), rotulo: aba(M, "buscar").rotulo }),
    folha(sub(M, "buscar", "favoritos")),
    folha(sub(M, "buscar", "buscas")),
    folha(sub(M, "pedidos", "pedidos"), "pedidos"),
    folha(PAGINAS_FORA_DAS_ABAS.publicarPedido),
    folha(sub(M, "pedidos", "candidaturas")),
    folha(sub(M, "pedidos", "propostas"), "propostas"),
    folha(sub(M, "pedidos", "visitas")),
    // Quem também é proprietário já tem "Contratos" no grupo do dinheiro (a mesma página mostra as duas seções): um lugar só.
    ...(c.proprietario ? [] : [folha(sub(M, "estadia", "contrato"))]),
    folha(sub(M, "estadia", "estadia")),
    ...(c.estadiaAtiva ? [folha(sub(M, "estadia", "solicitacoes"))] : []),
    // E1368: "Serviços" (/dashboard/servicos, serviços de parceiros) fica fora do menu.
  ];
  return { id: "moradia", rotulo: "Minha moradia", icone: "moradia", descricao: "Buscar, pedidos, candidaturas e a sua estadia", filhos };
}

function meusImoveis(): ItemMenuUnico {
  const P = ABAS_PROPRIETARIO;
  return {
    id: "imoveis",
    rotulo: "Meus imóveis",
    icone: "imoveis",
    descricao: "Anúncios, interessados e pedidos da cidade",
    filhos: [
      folha(aba(P, "anuncios")),
      folha(sub(P, "interessados", "interessados"), "interessados"),
      folha(sub(P, "interessados", "propostas")),
      folha(sub(P, "interessados", "fechamento")),
      folha(sub(P, "interessados", "pedidos-cidade")),
      folha({ ...sub(P, "interessados", "visitas"), id: "visitas-dono" }),
      folha(PAGINAS_FORA_DAS_ABAS.agenda),
      folha(PAGINAS_FORA_DAS_ABAS.anunciarOutro),
    ],
  };
}

function contratosEDinheiro(): ItemMenuUnico {
  const P = ABAS_PROPRIETARIO;
  return {
    id: "dinheiro",
    rotulo: "Contratos e dinheiro",
    icone: "dinheiro",
    descricao: "Contratos, ganhos, caução e recibos",
    filhos: (aba(P, "contratos").subabas ?? []).map((s) => folha({ ...s, id: s.id === "contratos" ? "contratos-dono" : s.id }, s.id === "contratos" ? "contratos" : undefined)),
  };
}

function trabalhoDoAvaliador(): ItemMenuUnico {
  const A = ABAS_PARCEIRO;
  return {
    id: "avaliador",
    rotulo: "Meu trabalho de avaliador",
    icone: "avaliador",
    descricao: "Pedidos, agenda e ganhos das avaliações",
    filhos: ["pedidos", "agenda", "ganhos"].map((id) => folha({ ...aba(A, id), id: `avaliador-${id}` })),
  };
}

function ferramentas(c: ContaDoMenu): ItemMenuUnico {
  const F = PAGINAS_FORA_DAS_ABAS;
  return {
    id: "ferramentas",
    rotulo: "Ferramentas",
    icone: "ferramentas",
    descricao: "Simulador e análise da carteira",
    filhos: [folha(F.simulador), ...(c.imoveisAtivos >= MIN_IMOVEIS_ANALISE_CARTEIRA ? [folha(F.carteira)] : []), ...(c.indicacoes ? [folha(F.indicacoes)] : [])],
  };
}

/** O menu da conta com sessão. A mesma lista no celular e no computador. */
export function menuUnico(c: ContaDoMenu): MenuUnico {
  const inicio: ItemMenuUnico = { id: "inicio", rotulo: aba(ABAS_MORADOR, "inicio").rotulo, icone: "inicio", href: aba(ABAS_MORADOR, "inicio").href };
  const mensagens: ItemMenuUnico = { id: "mensagens", rotulo: aba(ABAS_MORADOR, "mensagens").rotulo, icone: "mensagens", href: aba(ABAS_MORADOR, "mensagens").href, contador: "mensagens" };
  const soMorador = c.morador && !c.proprietario && !c.avaliador;
  const trabalho: ItemMenuUnico[] = [inicio];
  if (c.morador && soMorador) trabalho.push(minhaMoradia(c));
  if (c.proprietario) trabalho.push(meusImoveis(), contratosEDinheiro());
  if (c.avaliador) trabalho.push(trabalhoDoAvaliador());
  trabalho.push(mensagens);
  if (c.proprietario) trabalho.push(ferramentas(c));
  if (!c.proprietario) trabalho.push({ ...PAGINAS_FORA_DAS_ABAS.anunciar, icone: "anunciar", descricao: "Para quem ainda não anunciou" });
  if (c.morador && !soMorador) trabalho.push(minhaMoradia(c));
  if (c.equipe) trabalho.push({ ...PAGINAS_FORA_DAS_ABAS.equipe, icone: "equipe" });

  const conta: ItemMenuUnico = {
    id: "conta",
    rotulo: "Conta",
    icone: "conta",
    descricao: "Perfil, dados, segurança e notificações",
    filhos: ORDEM_CONTA.map((id) => folha(itemDaSecao(id), id === "notificacoes" ? "avisos" : undefined)),
  };
  const ajuda = itemDaSecao("ajuda");
  return {
    perfil: itemDaSecao("perfil").href,
    trabalho,
    pessoal: [conta, { id: "ajuda", rotulo: ajuda.rotulo, icone: "ajuda", href: HREF_AJUDA_CONTA, descricao: "Central de ajuda, termos e privacidade" }],
    sair: { id: "sair", rotulo: "Sair", icone: "sair", acao: "sair" },
  };
}

/** O menu de quem não entrou (sem barra de baixo: tudo pelo ≡), com Entrar e Criar conta embaixo. */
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
  return [...m.trabalho, ...m.pessoal].flatMap((i) => (i.filhos ? i.filhos.map((f) => f.href) : i.href ? [i.href] : []));
}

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
  if (p === aba(ABAS_MORADOR, "inicio").href) return aba(ABAS_MORADOR, "inicio").rotulo;
  // O painel do parceiro é uma página só com seções-âncora (Início · Pedidos · Agenda · Ganhos): a faixa diz o nome da
  // aba acesa na barra, como no mockup aprovado (avaliador: "Início" ao abrir) — nunca o "Viva Nomads" genérico.
  const daPagina = ABAS_PARCEIRO.filter((a) => a.href.split("#")[0] === p);
  if (daPagina.length) return (daPagina.find((a) => a.href.split("#")[1] === ancora) ?? daPagina[0]).rotulo;
  return tituloDaCasca;
}
