/**
 * MENUS-5 (25/10) — FONTE ÚNICA das abas do painel por papel: as abas do topo no computador e a barra de baixo do
 * celular saem DESTA lista (rótulos e hrefs idênticos nos dois). No máximo 5 destinos por papel; o resto vira subaba,
 * sino ou Conta (avatar). PURA (testada em abas-painel.test.ts); quem desenha é o TopoPainel (computador) e a
 * MobileTabBar (celular). O admin fora (trilha ADMIN: config/menu-admin.ts).
 *
 *  • Morador (MORADOR-NAV + E176 D1): Início · Buscar · Pedidos · Mensagens · Estadia — Estadia SEMPRE visível.
 *  • Proprietário (PROP-1): Início · Anúncios (E1488, 14/12; entre o E1425 e o E1488, "Meus imóveis") · Interessados · Contratos · Mensagens — igual no celular.
 *  • Parceiro: Início · Pedidos · Agenda · Ganhos · Mensagens (as seções do painel do parceiro, até o PARCEIRO-A).
 */
import { rotaAtiva } from "./menu-painel.ts";
import { paginaDeFerramenta } from "./ferramentas-dono.ts";
import { AREA_PARCEIRO } from "./areas-por-papel.ts";

export type IconeAba = "inicio" | "buscar" | "pedidos" | "mensagens" | "estadia" | "anuncios" | "interessados" | "contratos" | "agenda" | "ganhos";

export interface ItemAba {
  id: string;
  rotulo: string;
  href: string;
  /** Outras rotas que também acendem este item. */
  ativoEm?: readonly string[];
}

export interface AbaPainel extends ItemAba {
  icone: IconeAba;
  subabas?: readonly ItemAba[];
  /** Exige login (no celular, sem sessão, leva ao /auth). */
  authRequired?: boolean;
  /** Sem sessão, a aba leva aqui em vez do login (o Início do visitante é a home). */
  hrefSemLogin?: string;
  badge?: "mensagens" | "interessados";
  /** Nome acessível mais completo que o rótulo. */
  descricao?: string;
  /** E1404 (Daniel, 11/12): o nome curto na barra de baixo quando ela tem mais de 5 abas (a 390 px, 65 px por aba). */
  curto?: string;
}

export type PapelAbas = "morador" | "proprietario" | "parceiro";

export interface ContextoAbas {
  /** O morador tem contrato (estadia ativa ou contrato a assinar): aparece "Minha estadia". */
  comContrato: boolean;
}

/**
 * E443: o LOGO do cabeçalho logado é a saída do painel — leva à página inicial pública ("/"). O "Início" do menu (INICIO,
 * abaixo) leva ao painel. Antes o logo do computador apontava para o próprio /dashboard e lia como botão morto; o do
 * celular e o da equipe já iam à página inicial. No modo app, "/" cai na aba inicial do papel (proxy.ts).
 */
export const HREF_LOGO_PAINEL = "/";

const INICIO: AbaPainel = { id: "inicio", rotulo: "Início", href: "/dashboard", icone: "inicio", authRequired: true, hrefSemLogin: "/" };
const MENSAGENS: AbaPainel = { id: "mensagens", rotulo: "Mensagens", curto: "Chat", href: "/dashboard/mensagens", icone: "mensagens", authRequired: true, badge: "mensagens" };

/**
 * MENUS-5, item 4: "Minha estadia" não coube na barra de baixo a 390/360 px (laboratório menus-a: o rótulo cortava),
 * então os DOIS lugares (topo e barra) usam "Estadia" — fonte única. A tela continua com o título "Minha estadia".
 */
export const ROTULO_ESTADIA = "Estadia";

export const ABAS_MORADOR: readonly AbaPainel[] = [
  INICIO,
  {
    id: "buscar",
    rotulo: "Buscar",
    href: "/buscar",
    icone: "buscar",
    subabas: [
      { id: "buscar", rotulo: "Buscar", href: "/buscar" },
      { id: "favoritos", rotulo: "Favoritos", href: "/dashboard/favoritos", ativoEm: ["/dashboard/comparar", "/favoritos"] },
      { id: "buscas", rotulo: "Buscas salvas", href: "/dashboard/buscas" },
    ],
  },
  {
    id: "pedidos",
    rotulo: "Pedidos",
    href: "/dashboard/pedidos",
    icone: "pedidos",
    authRequired: true,
    subabas: [
      { id: "pedidos", rotulo: "Pedidos de moradia", href: "/dashboard/pedidos" },
      { id: "candidaturas", rotulo: "Candidaturas", href: "/dashboard/candidaturas" },
      { id: "propostas", rotulo: "Propostas", href: "/dashboard/propostas" },
      { id: "visitas", rotulo: "Visitas", href: "/dashboard/visitas" },
    ],
  },
  MENSAGENS,
  {
    id: "estadia",
    rotulo: ROTULO_ESTADIA,
    href: "/dashboard/locacoes",
    icone: "estadia",
    authRequired: true,
    ativoEm: ["/dashboard/estadia"],
    subabas: [
      { id: "estadia", rotulo: "Minha estadia", href: "/dashboard/locacoes", ativoEm: ["/dashboard/estadia"] },
      { id: "contrato", rotulo: "Contrato", href: "/dashboard/contratos" },
      { id: "solicitacoes", rotulo: "Solicitações", href: "/dashboard/solicitacoes" },
      { id: "servicos", rotulo: "Serviços", href: "/dashboard/servicos" },
    ],
  },
];

/** E176 (D1): Contratos ganha a subaba "Ganhos" (/dashboard/ganhos). */
export const GANHOS_DISPONIVEL = true;

export const ABAS_PROPRIETARIO: readonly AbaPainel[] = [
  INICIO,
  // E1488 (decisão do coordenador de 14/12/2026): a aba chama-se "Anúncios" (antes "Meus imóveis", E1425); o mesmo
  // rótulo no título do app (TITULOS_APP) e no sub-item do menu. "Meus imóveis" fica só como nome do grupo do menu.
  // O id segue "anuncios" (testids e âncoras estáveis).
  { id: "anuncios", rotulo: "Anúncios", href: "/dashboard/imoveis", icone: "anuncios", authRequired: true },
  {
    id: "interessados",
    rotulo: "Interessados",
    curto: "Interesse",
    href: "/dashboard/leads",
    icone: "interessados",
    authRequired: true,
    subabas: [
      { id: "interessados", rotulo: "Interessados", href: "/dashboard/leads" },
      // As propostas que o dono envia moram em /dashboard/orcamentos; /dashboard/propostas é a lista do lado morador
      // (as que ele recebeu). As duas acendem a mesma subaba. E491: o nome é o da página que ela abre, "Orçamentos"
      // (nomenclatura do E440 — orçamento ORC-…); o id segue "propostas" (âncoras e testids estáveis).
      { id: "propostas", rotulo: "Orçamentos", href: "/dashboard/orcamentos", ativoEm: ["/dashboard/propostas"] },
      { id: "fechamento", rotulo: "Fechamento", href: "/dashboard/fechamento" },
      { id: "pedidos-cidade", rotulo: "Pedidos na cidade", href: "/dashboard/pedidos-cidade" },
      // E211: as visitas recebidas nos imóveis do dono (e o detalhe de cada uma).
      { id: "visitas", rotulo: "Visitas", href: "/dashboard/visitas?de=dono", ativoEm: ["/dashboard/visitas"] },
    ],
  },
  {
    id: "contratos",
    rotulo: "Contratos",
    href: "/dashboard/contratos",
    icone: "contratos",
    authRequired: true,
    subabas: [
      { id: "contratos", rotulo: "Contratos", href: "/dashboard/contratos" },
      ...(GANHOS_DISPONIVEL ? [{ id: "ganhos", rotulo: "Ganhos", href: "/dashboard/ganhos" }] : []),
      { id: "caucao", rotulo: "Caução", href: "/dashboard/garantias" },
      { id: "recibos", rotulo: "Recibos e documentos", href: "/dashboard/recibos" }, // Pista 4, ronda 7: o nome da tela 7 do mockup
    ],
  },
  MENSAGENS,
];

/** Parceiro aprovado: as abas do meio são as seções do painel do parceiro (âncoras em /dashboard/parceiro). */
export const ABAS_PARCEIRO: readonly AbaPainel[] = [
  // E459: o Início do parceiro é o topo do painel DELE (não o /dashboard do dono) — mais uma âncora da mesma página.
  { ...INICIO, href: "/dashboard/parceiro#inicio" },
  { id: "pedidos", rotulo: "Pedidos", href: "/dashboard/parceiro#pedidos", icone: "pedidos", authRequired: true, ativoEm: ["/dashboard/servicos/pedidos"] },
  { id: "agenda", rotulo: "Agenda", href: "/dashboard/parceiro#agenda", icone: "agenda", authRequired: true },
  { id: "ganhos", rotulo: "Ganhos", href: "/dashboard/parceiro#ganhos", icone: "ganhos", authRequired: true },
  MENSAGENS,
];

const BASE: Record<PapelAbas, readonly AbaPainel[]> = { morador: ABAS_MORADOR, proprietario: ABAS_PROPRIETARIO, parceiro: ABAS_PARCEIRO };

/** As abas do papel neste contexto (no máximo 5). Sem papel (admin nas telas /admin): nenhuma. */
export function abasDoPapelPainel(papel: PapelAbas | null, ctx: ContextoAbas = { comContrato: false }): readonly AbaPainel[] {
  if (!papel) return [];
  // E176 (D1): a aba "Estadia" do morador aparece SEMPRE (sem estadia, a tela mostra o estado vazio com o caminho para
  // buscar). `ctx` fica para quem ainda passa o contexto.
  void ctx;
  return BASE[papel];
}

/**
 * E1495 (Gerente, 14/12 — resíduo do E1487 provado ao vivo: menu único SEM troca de modo). O conjunto das abas de
 * trabalho é o da CONTA, não o do modo nem o da página aberta: proprietário quando a conta tem imóvel (o mesmo dado que
 * abre o grupo «Meus imóveis» do menu), senão morador. Antes (papelDaBarra), o modo ativo e a área da página escolhiam o
 * conjunto, e o dono que abria /dashboard/pedidos via as abas do morador.
 * O painel do parceiro aprovado (abas-âncora da própria página) e a escolha de parceiro ficam como estavam (E340/E459).
 * Admin nas telas /admin: nenhuma (a área da equipe tem a sua barra).
 */
export function papelDasAbasDaConta(p: {
  admin: boolean;
  pathname: string;
  proprietario: boolean;
  parceiroAprovado: boolean;
  preferenciaParceiro?: boolean;
}): PapelAbas | null {
  if (p.admin && (p.pathname === "/admin" || p.pathname.startsWith("/admin/"))) return null;
  const naAreaDoParceiro = AREA_PARCEIRO.some((r) => p.pathname === r || p.pathname.startsWith(r + "/"));
  if (p.parceiroAprovado && (p.preferenciaParceiro || naAreaDoParceiro)) return "parceiro";
  return p.proprietario ? "proprietario" : "morador";
}

function acende(item: ItemAba, pathname: string): boolean {
  return [item.href, ...(item.ativoEm ?? [])].some((h) => !h.includes("#") && rotaAtiva(h, pathname));
}

/**
 * CK-23 (decisão do Daniel, 13/12/2026, igual aos mockups aprovados): as telas da vistoria (check-in e check-out, em
 * /dashboard/estadia/<id>/conferencia/...) levam só a barra normal do aplicativo e o "← Voltar". A fileira de subabas da
 * Estadia ("Minha estadia · Contrato · Solicitações · Serviços") não fica por cima delas. Em todo o resto, fica.
 */
export function subabasNaRota(pathname: string): boolean {
  return !/^\/dashboard\/estadia\/[^/]+\/conferencia(?:\/|$)/.test(pathname);
}

/** A aba acesa nesta rota (a aba ou qualquer subaba dela); fora delas, nenhuma. */
export function abaAtivaPainel(abas: readonly AbaPainel[], pathname: string, secao: string | null = null): AbaPainel | null {
  // E1472 (4): dentro de Ferramentas o cabeçalho fica estável — o Início aceso (as ferramentas nascem dele) e nenhuma
  // subaba de outra área, mesmo quando a ferramenta mostra o conteúdo de uma tela de Contratos ou de Interessados.
  if (paginaDeFerramenta(pathname)) return abas.find((a) => a.id === "inicio") ?? null;
  for (const aba of abas) {
    if (acende(aba, pathname) || (aba.subabas ?? []).some((s) => acende(s, pathname))) return aba;
  }
  // Abas-âncora (parceiro): E340/E460 — a da área atual (ancoraAtiva).
  const id = ancoraAtiva(abas, pathname, secao);
  return id ? (abas.find((a) => a.href.split("#")[1] === id) ?? null) : null;
}

/**
 * E460: a aba-âncora acesa (painel do parceiro, uma página com #inicio, #pedidos, #agenda, #ganhos). Na raiz do painel,
 * a seção visível (sem seção medida, a 1ª — Início, E459); numa subpágina do painel (ex.: /dashboard/parceiro/avaliacao),
 * a 1ª — a área do painel, nunca a seção que ficou guardada da página de antes; fora do painel, nenhuma.
 */
export function ancoraAtiva(abas: readonly { href: string }[], pathname: string, secao: string | null): string | null {
  const ancoras = abas.filter((a) => a.href.includes("#")).map((a) => ({ base: a.href.split("#")[0], id: a.href.split("#")[1] }));
  const daRota = ancoras.filter((a) => rotaAtiva(a.base, pathname));
  if (!daRota.length) return null;
  if (pathname !== daRota[0].base) return daRota[0].id;
  return (secao && daRota.some((a) => a.id === secao) ? secao : null) ?? daRota[0].id;
}

/** E340: a rota e os ids das seções das abas-âncora (ex.: "/dashboard/parceiro" → pedidos, agenda, ganhos). */
export function ancorasDasAbas(abas: readonly { href: string }[]): { rota: string; ids: string[] } | null {
  const comAncora = abas.filter((a) => a.href.includes("#"));
  if (!comAncora.length) return null;
  return { rota: comAncora[0].href.split("#")[0], ids: comAncora.map((a) => a.href.split("#")[1]) };
}

/** A subaba acesa nesta rota (dentro da aba ativa). */
export function subabaAtivaPainel(abas: readonly AbaPainel[], pathname: string): ItemAba | null {
  const aba = abaAtivaPainel(abas, pathname);
  return (aba?.subabas ?? []).find((s) => acende(s, pathname)) ?? null;
}

/** Itens do menu da Conta (avatar): links, e as ações de troca de modo e de sair. */
export interface ItemConta extends ItemAba {
  acao?: "modo-morador" | "modo-proprietario" | "sair";
}

/**
 * E176 (mockups aprovados do menu): o avatar é um ATALHO CURTO — Minha conta · Modo <outro papel> · Ajuda · Sair. Perfil,
 * verificação, pagamentos, notificações, avaliações e plano moram dentro da Conta (um nome só para cada tela, E85).
 */
const MINHA_CONTA: ItemConta = { id: "conta", rotulo: "Minha conta", href: "/dashboard/conta" };
// E185: "Ajuda" tem UM destino em todos os menus (nomes únicos por destino, pacote de menus): a Ajuda da Conta, que
// leva à Central de ajuda, aos termos e ao "Sair da conta". Antes o avatar ia para a Central pública (/ajuda).
export const HREF_AJUDA_CONTA = "/dashboard/conta/ajuda";
const AJUDA: ItemConta = { id: "ajuda", rotulo: "Ajuda", href: HREF_AJUDA_CONTA };
/** E1371: o caminho para o painel do parceiro no menu da Conta (um padrão só, em todas as páginas). */
export const PARCEIRO_CONTA: ItemConta = { id: "parceiro", rotulo: "Parceiro", href: "/dashboard/parceiro" };

/**
 * O menu da Conta por papel (o mesmo no "Conta ▾" do computador e no avatar do celular). MENUS-5, item 3: as
 * Ferramentas saem daqui (viram os cartões do Início do dono com "Todas as ferramentas").
 */
export function itensDaConta(papel: PapelAbas | null, p: { temImovel: boolean; admin?: boolean; pathname?: string; parceiro?: boolean }): ItemConta[] {
  const itens: ItemConta[] = [MINHA_CONTA];
  if (papel === "proprietario") {
    itens.push({ id: "modo-morador", rotulo: "Modo morador", href: "/dashboard", acao: "modo-morador" });
  } else if (p.temImovel) {
    // Quem já anunciou troca de modo aqui. Morador puro não vê nada do dono (E167, QA 25/10: nem "Anunciar meu
    // imóvel" nem Ferramentas) — a porta de anunciar é a do site público.
    itens.push({ id: "modo-proprietario", rotulo: "Modo proprietário", href: "/dashboard", acao: "modo-proprietario" });
  }
  // E1371: a conta de parceiro aprovado tem SEMPRE o caminho para o painel dela, no mesmo lugar (logo antes de "Ajuda"), em
  // todas as páginas e em todo papel. Antes ele dependia do papel que a página pedia: aparecia numa e sumia noutra.
  if (p.parceiro) itens.push(PARCEIRO_CONTA);
  itens.push(AJUDA);
  // Só contas da equipe (fora dos 4 itens de morador/dono): é a única porta do painel para o /admin.
  if (p.admin) itens.push({ id: "admin", rotulo: "Painel admin", href: "/admin" });
  // E185 + E312 (QA 31/10): "Sair" aparece UMA vez no total — aqui, no menu da Conta, em todas as telas (inclusive a
  // Ajuda, que deixou de ter o botão próprio).
  itens.push({ id: "sair", rotulo: "Sair", href: "/", acao: "sair" });
  return itens;
}

/**
 * E788 (reprova 11/11): o menu do avatar "Equipe" no topo do admin — Minha conta · Ajuda · Sair. Sem "Painel admin" (quem
 * abre já está nele) e sem troca de modo (a área da equipe não tem modo morador/proprietário).
 */
export function itensDaEquipe(): ItemConta[] {
  return [MINHA_CONTA, AJUDA, { id: "sair", rotulo: "Sair", href: "/", acao: "sair" }];
}

/** O sino do topo leva às notificações do painel (os avisos moram nele). */
export const HREF_SINO = "/dashboard/notificacoes";
