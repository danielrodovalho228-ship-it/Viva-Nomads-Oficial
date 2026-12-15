/**
 * Itens do menu do painel POR PAPEL (Prompt 42, item 3). Esta lista é o que se edita para mudar o menu (Pista B); o
 * componente que desenha (DashboardShell + MenuCascata) não muda (Pista A). A montagem fica em menu-painel.ts.
 *
 * Conta única (ordem 9f3085d8): todo usuário é morador (vê "Minha moradia"); proprietário = já anunciou um imóvel;
 * parceiro = tem a parceria ou um pedido dela; admin = equipe. As seções aparecem NESTA ordem, só para quem tem o
 * papel; `quando` esconde um item específico conforme o contexto (estadia ativa, imóveis ativos…).
 *
 * REGRA PERMANENTE (0.5): todo href aponta para rota interna do painel (/dashboard/*, /qualificar ou /admin*) — exceto
 * a busca pública (/buscar) e o formulário do pedido (/pedidos/novo). O teste menu-por-papel.test.ts confere.
 */

import { PROGRAMA_INDICACAO } from "../lib/flags.ts";
import { FERRAMENTAS_DONO, type FerramentaDoDono } from "./ferramentas-dono.ts";

/**
 * E1487 (v3.1 do coordenador, 14/12, "Definindo o destino dos itens do menu"): os nomes dos grupos do MENU ÚNICO (o
 * painel da direita, o mesmo no celular e no computador). É a lista única destes nomes: o menu (lib/menu-unico) lê-os
 * daqui e nenhum nome de grupo fica escrito na tela. Ordem: Início, os grupos de trabalho dos papéis da conta, Conta,
 * Ajuda e Sair por fim.
 */
export const GRUPOS_DO_MENU = {
  inicio: "Início",
  moradia: "Minha moradia",
  imoveis: "Meus imóveis",
  dinheiro: "Contratos e dinheiro",
  mensagensEFerramentas: "Mensagens e Ferramentas",
  avaliador: "Meu trabalho de avaliador",
  conta: "Conta",
  ajuda: "Ajuda",
  sair: "Sair",
} as const;

export type IconeMenu =
  | "visao" | "moradia" | "buscar" | "favoritos" | "buscas" | "pedidos" | "candidaturas"
  | "visitas" | "estadias" | "solicitacoes" | "mensagens" | "notificacoes" | "imoveis" | "interessados"
  | "pedidosCidade" | "fechamento" | "contratos" | "garantias" | "conferencia" | "ferramentas"
  | "simulador" | "roi" | "carteira" | "orcamentos" | "conta" | "verificacao" | "assinatura"
  | "admin" | "documentos" | "atendimento" | "parceiros" | "fotografos" | "financeiro"
  | "socios" | "marketing" | "agentes" | "operacao" | "rede" | "dinheiro" | "anunciar";

export interface ItemMenu {
  /** Chave estável (testes, estado aberto/fechado, badges). */
  id: string;
  rotulo: string;
  icone: IconeMenu;
  /** Folha: link. Grupo: sem href, com filhos. */
  href?: string;
  filhos?: ItemMenu[];
}

export interface ContextoMenu {
  /** A conta já anunciou ao menos um imóvel (qualquer status). */
  temImovel: boolean;
  admin: boolean;
  /** Há estadia ativa — revela "Solicitações". */
  estadiaAtiva: boolean;
  plano?: string;
  /** Imóveis ATIVOS do dono: com 3 ou mais (regra das faixas), aparece a "Análise da carteira". */
  imoveisAtivos?: number;
  /** Prompt 31a: a conta tem o papel de parceiro (ou um pedido de parceria) — revela o item "Parceiro". */
  parceiro?: boolean;
  /**
   * PAPEL-B: o papel ativo. A seção dele vem logo depois da Visão geral (o resto segue na ordem de sempre). Só muda a
   * ordem: nenhuma seção some ou aparece por causa dele.
   */
  papelAtivo?: "morador" | "proprietario" | "parceiro" | null;
  /** PROP-1: o modo em uso. No modo dono, os itens do lado morador (Minha moradia) não aparecem. */
  modo?: "owner" | "tenant";
}

export type PapelMenu = "todos" | "morador" | "proprietario" | "parceiro" | "admin";

/** Item da lista: o ItemMenu com a condição opcional de exibição. */
export interface ItemDoPapel extends Omit<ItemMenu, "filhos"> {
  filhos?: ItemDoPapel[];
  quando?: (ctx: ContextoMenu) => boolean;
}

export interface SecaoDoPapel {
  papel: PapelMenu;
  itens: ItemDoPapel[];
}

/** Quem tem cada papel, a partir do contexto da conta. */
export function temPapel(papel: PapelMenu, ctx: ContextoMenu): boolean {
  if (papel === "todos" || papel === "morador") return true;
  if (papel === "proprietario") return ctx.temImovel;
  if (papel === "parceiro") return !!ctx.parceiro;
  return ctx.admin;
}

// ADMIN-1: em /dashboard* o admin vê as áreas de usuário e UM item que leva ao painel; a barra do admin (só em /admin*)
// mora em config/menu-admin.ts.
const ADMIN: ItemDoPapel[] = [{ id: "admin", rotulo: "Painel admin", icone: "admin", href: "/admin" }];

const MORADOR: ItemDoPapel[] = [
  {
    id: "moradia",
    rotulo: GRUPOS_DO_MENU.moradia,
    icone: "moradia",
    filhos: [
      { id: "buscar", rotulo: "Buscar imóveis", icone: "buscar", href: "/buscar" },
      { id: "favoritos", rotulo: "Favoritos & comparações", icone: "favoritos", href: "/dashboard/favoritos" },
      { id: "buscas", rotulo: "Buscas salvas", icone: "buscas", href: "/dashboard/buscas" },
      { id: "pedidos", rotulo: "Meus pedidos", icone: "pedidos", href: "/dashboard/pedidos" },
      // Prompt 30, item 6: a porta do pedido no menu do inquilino (o formulário é a página pública /pedidos/novo).
      { id: "publicar-pedido", rotulo: "Publicar pedido de moradia", icone: "pedidos", href: "/pedidos/novo" },
      { id: "candidaturas", rotulo: "Candidaturas", icone: "candidaturas", href: "/dashboard/candidaturas" },
      // Prompt 27 (item 7): as propostas que os proprietários enviaram, com o número das que esperam a resposta.
      { id: "propostas-inquilino", rotulo: "Propostas", icone: "orcamentos", href: "/dashboard/propostas" },
      { id: "visitas", rotulo: "Visitas por vídeo", icone: "visitas", href: "/dashboard/visitas" },
      // Prompt 28: contrato aguardando assinatura ainda não é locação — "Contratos" (com o número do que falta assinar)
      // e "Locações" (as ativas e as encerradas).
      { id: "contratos-inquilino", rotulo: "Contratos", icone: "contratos", href: "/dashboard/contratos" },
      // Adendo ao prompt 28: o dono (tem imóvel) sem estadia própria não vê "Locações" — o lugar dele é
      // "Contratos & blocos"; o inquilino continua vendo.
      { id: "estadias", rotulo: "Locações", icone: "estadias", href: "/dashboard/locacoes", quando: (ctx) => !(ctx.temImovel && !ctx.estadiaAtiva) },
      { id: "solicitacoes", rotulo: "Solicitações", icone: "solicitacoes", href: "/dashboard/solicitacoes", quando: (ctx) => ctx.estadiaAtiva },
      // Ordem 521c5af7 (S1): serviços de parceiros, só para quem tem locação ativa.
      { id: "servicos", rotulo: "Serviços", icone: "ferramentas", href: "/dashboard/servicos", quando: (ctx) => ctx.estadiaAtiva },
    ],
  },
];

const COMUNICACAO: ItemDoPapel[] = [
  {
    id: "comunicacao",
    rotulo: "Mensagens",
    icone: "mensagens",
    filhos: [
      { id: "mensagens", rotulo: "Mensagens", icone: "mensagens", href: "/dashboard/mensagens" },
      { id: "notificacoes", rotulo: "Notificações", icone: "notificacoes", href: "/dashboard/notificacoes" },
    ],
  },
];

const PROPRIETARIO: ItemDoPapel[] = [
  {
    id: "imoveis",
    rotulo: GRUPOS_DO_MENU.imoveis,
    icone: "imoveis",
    filhos: [
      { id: "imoveis-lista", rotulo: "Anúncios", icone: "imoveis", href: "/dashboard/imoveis" },
      { id: "interessados", rotulo: "Interessados", icone: "interessados", href: "/dashboard/leads" },
      // E1471, F1: os Orçamentos saíram do grupo Ferramentas (que é só o conjunto da fonte única) e moram aqui, junto dos
      // Interessados — como na subaba Interessados › Orçamentos do topo.
      { id: "orcamentos", rotulo: "Orçamentos", icone: "orcamentos", href: "/dashboard/orcamentos" },
      { id: "pedidos-cidade", rotulo: "Pedidos de moradia", icone: "pedidosCidade", href: "/dashboard/pedidos-cidade" },
      { id: "fechamento", rotulo: "Fechamento", icone: "fechamento", href: "/dashboard/fechamento" },
    ],
  },
  {
    id: "contratos",
    rotulo: "Contratos e garantias",
    icone: "contratos",
    filhos: [
      { id: "contratos-lista", rotulo: "Contratos & blocos", icone: "contratos", href: "/dashboard/contratos" },
      { id: "garantias", rotulo: "Caução e garantias", icone: "garantias", href: "/dashboard/garantias" },
      // PROP-1: "Conferência de entrada" saiu do menu (o PROP-5 a leva para dentro de cada contrato).
      // E1471, F1: "Recibos e notas" e "Ganhos" moram no grupo Ferramentas (a fonte única), uma entrada só cada um.
    ],
  },
];

// Prompt 31a: o papel de parceiro é a tabela parceiros (conta única); o item aparece quando ela existe.
const PARCEIRO: ItemDoPapel[] = [{ id: "parceiro", rotulo: "Parceiro", icone: "parceiros", href: "/dashboard/parceiro" }];

const ICONE_DA_FERRAMENTA: Record<FerramentaDoDono["id"], IconeMenu> = {
  simulador: "simulador",
  mobilia: "roi",
  impostos: "documentos",
  carteira: "carteira",
  comparar: "carteira",
  "preco-justo": "carteira",
  desempenho: "imoveis",
  orcamentos: "orcamentos",
  fechamento: "fechamento",
  contratos: "contratos",
  recibos: "documentos",
  agenda: "visitas",
  garantias: "garantias",
  verificacao: "verificacao",
  solicitacoes: "solicitacoes",
  "seguro-incendio": "garantias",
  ganhos: "dinheiro",
  resumo: "documentos",
  respostas: "mensagens",
  "mensagens-programadas": "mensagens",
};

const CONTA_FILHOS: ItemDoPapel[] = [
  { id: "conta-dados", rotulo: "Perfil", icone: "conta", href: "/dashboard/conta" },
  { id: "avaliacoes", rotulo: "Avaliações", icone: "conta", href: "/dashboard/avaliacoes" },
  { id: "verificacao", rotulo: "Verificação", icone: "verificacao", href: "/dashboard/verificacao" },
];

/**
 * E1471, F5 (aditamento de 12/12: as 20 ferramentas em quatro grupos): "nenhuma ferramenta fica escondida" sem repetir
 * link no menu. A ferramenta cuja tela já tem entrada noutro grupo do menu não se repete aqui; se essa entrada é
 * condicional (ex.: Solicitações do morador, só com estadia ativa), a ferramenta aparece aqui quando a outra não aparece.
 */
const caminhoDe = (h: string) => h.split("#")[0];
const FOLHAS_FORA: ItemDoPapel[] = [...MORADOR, ...COMUNICACAO, ...PROPRIETARIO, ...PARCEIRO].flatMap((g) => g.filhos ?? [g]).concat(CONTA_FILHOS);
function itensDasFerramentas(): ItemDoPapel[] {
  const out: ItemDoPapel[] = [];
  for (const f of FERRAMENTAS_DONO) {
    if (!f.href) continue; // o seguro incêndio (em estruturação) não abre: fica na página, sem link.
    const fora = FOLHAS_FORA.filter((x) => x.href && caminhoDe(x.href) === caminhoDe(f.href!) && !x.href.includes("#"));
    if (fora.some((x) => !x.quando)) continue;
    const outra = fora[0]?.quando;
    const comCasa = f.soComCasa;
    const quando = comCasa || outra ? (ctx: ContextoMenu) => (!comCasa || ctx.temImovel) && !(outra?.(ctx) ?? false) : undefined;
    // Id único no menu inteiro: se a folha de outro grupo já usa este id (ex.: as Solicitações do morador), prefixa.
    const id = FOLHAS_FORA.some((x) => x.id === f.id) ? `ferramenta-${f.id}` : f.id;
    out.push({ id, rotulo: f.rotulo, icone: ICONE_DA_FERRAMENTA[f.id], href: f.href, ...(quando ? { quando } : {}) });
  }
  return out;
}

const FERRAMENTAS_E_CONTA: ItemDoPapel[] = [
  {
    id: "ferramentas",
    rotulo: "Ferramentas",
    icone: "ferramentas",
    filhos: [
      { id: "ferramentas-todas", rotulo: "Todas as ferramentas", icone: "ferramentas", href: "/dashboard/ferramentas" },
      // E1471, F1/F5: o MESMO conjunto do cartão do Início e de "Todas as ferramentas" (config/ferramentas-dono.ts), com
      // os Ganhos sempre dentro. Sem casa, só as de decidir; o que já tem entrada noutro grupo não se repete.
      ...itensDasFerramentas(),
      // NAV-A: o programa de indicação saiu do menu da Conta (a Conta é só a pessoa) e mora aqui, com a mesma chave.
      { id: "indicacoes", rotulo: "Indicações", icone: "ferramentas", href: "/dashboard/indicacoes", quando: () => PROGRAMA_INDICACAO },
    ],
  },
  {
    id: "conta",
    rotulo: "Minha conta",
    icone: "conta",
    filhos: CONTA_FILHOS,
  },
];

/** O menu inteiro, na ordem em que aparece. Cada seção só entra para quem tem o papel. */
export const MENU_POR_PAPEL: SecaoDoPapel[] = [
  { papel: "todos", itens: [{ id: "visao", rotulo: "Visão geral", icone: "visao", href: "/dashboard" }] },
  { papel: "admin", itens: ADMIN },
  { papel: "morador", itens: MORADOR },
  { papel: "todos", itens: COMUNICACAO },
  { papel: "proprietario", itens: PROPRIETARIO },
  { papel: "parceiro", itens: PARCEIRO },
  { papel: "todos", itens: FERRAMENTAS_E_CONTA },
];

/** Botão de entrada para quem nunca anunciou. */
export const ANUNCIAR: ItemMenu = {
  id: "anunciar",
  rotulo: "Anuncie o seu imóvel",
  icone: "anunciar",
  // Menu tela 14 (mockup menu-destinos-celular.html): a entrada do Anuncie, que começa o cadastro direto no passo 1.
  href: "/dashboard/anunciar",
};
