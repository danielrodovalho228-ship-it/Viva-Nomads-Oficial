import { papelAtivo } from "./papel/papel-ativo.ts";
import {
  Search,
  MessageSquare,
  House,
  Building2,
  KeyRound,
  Wallet,
  ClipboardList,
  CalendarDays,
  Users,
  FileSignature,
  LogIn,
  UserRound,
} from "lucide-react";
import { ABAS_MORADOR, ABAS_PARCEIRO, ABAS_PROPRIETARIO, abasDoPapelPainel, type AbaPainel, type ContextoAbas, type IconeAba } from "../config/abas-painel.ts";
// Um nome por destino (nota do Gerente, 15/12): os títulos das telas 5, 10, 12 e 13 vêm da constante de cada tela, que a
// cura da casca liga ao src/lib/conta/secoes.ts. Nada escrito à mão aqui.
import { TITULO_TAXAS_E_PAGAMENTOS } from "./conta/taxas-e-pagamentos.ts";
import { TITULO_DOCUMENTOS_E_VERIFICACAO } from "./conta/documentos-e-verificacao.ts";
import { TITULO_DADOS_FISCAIS } from "./conta/tela-dados-fiscais.ts";
import { TITULO_MINHAS_VERIFICACOES } from "./verificacoes/minhas-verificacoes.ts";

/**
 * Abas da BARRA INFERIOR. MENUS-5: saem da MESMA lista das abas do topo do computador (config/abas-painel.ts) —
 * rótulos e hrefs idênticos nos dois. No máximo 5 por papel; a aba "Perfil" saiu (a Conta abre no avatar do topo).
 *  - morador:      Início · Buscar · Pedidos · Mensagens · Estadia (sempre, E176 D1)
 *  - proprietário: Início · Anúncios · Interessados · Contratos · Mensagens
 *  - parceiro:     Início · Pedidos · Agenda · Ganhos · Mensagens
 */
export interface MobileTab {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  /** Exige login — sem sessão, a aba leva a /auth?redirect=<href>. */
  authRequired?: boolean;
  /** Sem sessão, a aba leva aqui em vez do login (ex.: Início do visitante = a home). */
  hrefSemLogin?: string;
  /** Chave de contador (badge). Preenchido pela casca quando houver dado. */
  badge?: "mensagens" | "interessados" | "equipe" | "avisos";
  /** Rótulo curto quando a barra tem mais de 5 abas (ex.: admin com "Equipe"), para não encavalar. */
  curto?: string;
  /** Prefixos que também deixam a aba ativa (ex.: as subabas). */
  ativoEm?: readonly string[];
  /** Nome acessível mais completo que o rótulo. */
  descricao?: string;
}

export type PapelBarra = "morador" | "proprietario" | "parceiro";

/** Rótulo do papel ativo no cabeçalho (foto pequena + papel). */
export const ROTULO_PAPEL: Record<PapelBarra, string> = {
  morador: "Morador",
  proprietario: "Proprietário",
  parceiro: "Parceiro",
};

/** "Ganhos" do proprietário: o valor mensal vai direto do morador para o dono (a Viva não segura dinheiro). */
export const ROTULO_GANHOS_DONO = "pago direto na sua conta";

const ICONES: Record<IconeAba, MobileTab["icon"]> = {
  inicio: House,
  buscar: Search,
  pedidos: ClipboardList,
  mensagens: MessageSquare,
  estadia: KeyRound,
  anuncios: Building2,
  interessados: Users,
  contratos: FileSignature,
  agenda: CalendarDays,
  ganhos: Wallet,
};

/** Aba do topo → aba da barra de baixo (mesmo rótulo e href; as subabas também acendem a aba). */
function paraBarra(a: AbaPainel): MobileTab {
  return {
    href: a.href,
    label: a.rotulo,
    icon: ICONES[a.icone],
    authRequired: a.authRequired,
    hrefSemLogin: a.hrefSemLogin,
    badge: a.badge,
    curto: a.curto,
    descricao: a.descricao,
    ativoEm: [...(a.ativoEm ?? []), ...(a.subabas ?? []).flatMap((s) => [s.href, ...(s.ativoEm ?? [])])].filter((h) => h !== a.href),
  };
}

/** As abas da barra do papel (com contrato, o morador ganha "Minha estadia"). */
export function abasDaBarra(papel: PapelBarra, ctx?: ContextoAbas): MobileTab[] {
  return abasDoPapelPainel(papel, ctx).map(paraBarra);
}

export const MORADOR_TABS: MobileTab[] = abasDaBarra("morador", { comContrato: true });
export const PROPRIETARIO_TABS: MobileTab[] = abasDaBarra("proprietario");
export const PARCEIRO_TABS: MobileTab[] = abasDaBarra("parceiro");

export const ABAS_POR_PAPEL: Record<PapelBarra, MobileTab[]> = {
  morador: MORADOR_TABS,
  proprietario: PROPRIETARIO_TABS,
  parceiro: PARCEIRO_TABS,
};

/**
 * Papel da barra = o papel ATIVO (PAPEL-B, fonte única em lib/papel/papel-ativo.ts): admin nas telas /admin → nenhum
 * (Equipe, sem barra); a área da página aberta (proprietário, morador ou parceiro aprovado); a escolha de parceiro (selo
 * do topo ou Conta, gravada no perfil); senão o modo. `preferenciaParceiro` = parceiro escolhido como papel ativo.
 */
export function papelDaBarra(p: {
  admin: boolean;
  modo: "owner" | "tenant";
  parceiroAprovado: boolean;
  preferenciaParceiro?: boolean;
  pathname?: string;
}): PapelBarra | null {
  return papelAtivo({ admin: p.admin, modo: p.modo, parceiroEscolhido: !!p.preferenciaParceiro, parceiroAprovado: p.parceiroAprovado, pathname: p.pathname });
}

/**
 * E1404 (Daniel, 11/12): sem a barra do topo no celular, a entrada da conta vira a 6.ª aba da barra de baixo do SITE —
 * "Entrar" sem sessão; "Conta" com sessão, com o selo de contagem dos avisos (o número do antigo sino). As telas que moram
 * na Conta (Notificações, Avaliações) também a acendem. O app tem o seu cabeçalho com a Conta: lá a barra fica com 5.
 */
export function abaDaConta(logado: boolean): MobileTab {
  if (!logado) return { href: "/auth", label: "Entrar", icon: LogIn, descricao: "Entrar ou criar conta" };
  return {
    href: "/dashboard/conta",
    label: "Conta",
    icon: UserRound,
    badge: "avisos",
    // Sem `descricao`: o nome acessível vem do conteúdo — o selo ("3 avisos não lidos") e o rótulo "Conta".
    ativoEm: ["/dashboard/notificacoes", "/dashboard/avaliacoes"],
  };
}

/** As abas da barra do site no celular: as do papel + Entrar/Conta (E1404). */
export function abasDaBarraWeb(papel: PapelBarra | null, ctx: ContextoAbas | undefined, logado: boolean): MobileTab[] {
  const abas = abasDoPapel(papel, ctx);
  return abas.length ? [...abas, abaDaConta(logado)] : [];
}

/** O rótulo na barra: com mais de 5 abas, o nome curto ("Chat", "Interesse"); o título da tela não muda (E1404). */
export function rotuloDaAba(tab: Pick<MobileTab, "label" | "curto">, total: number): string {
  return total > 5 && tab.curto ? tab.curto : tab.label;
}

/** Abas do papel (admin: nenhuma). */
export function abasDoPapel(papel: PapelBarra | null, ctx?: ContextoAbas): MobileTab[] {
  return papel ? abasDaBarra(papel, ctx) : [];
}

/** Títulos das telas no cabeçalho curto do app. */
const TITULOS_APP: [RegExp, string][] = [
  [/^\/dashboard\/?$/, "Painel"],
  [/^\/dashboard\/imoveis\/novo/, "Anunciar imóvel"],
  // E1425 (mockup menu-destinos, tela 6): a escolha da casa em "Editar anúncio" tem o nome do item do menu.
  [/^\/dashboard\/imoveis\/editar\/?$/, "Editar anúncio"],
  [/^\/dashboard\/imoveis\/[^/]+\/editar/, "Editar anúncio"],
  // E1425 (decisão do Gerente de 13/12/2026): a secção dos anúncios do dono chama-se "Meus imóveis", como a aba.
  // E1488 (coordenador, 14/12): o destino /dashboard/imoveis lê "Anúncios", o mesmo rótulo da aba e do menu.
  [/^\/dashboard\/imoveis/, "Anúncios"],
  [/^\/dashboard\/leads/, "Interessados"],
  [/^\/dashboard\/mensagens/, "Mensagens"],
  [/^\/(dashboard\/)?favoritos/, "Favoritos"],
  [/^\/dashboard\/comparar/, "Comparar"],
  [/^\/dashboard\/candidaturas/, "Candidaturas"],
  [/^\/dashboard\/visitas/, "Visitas"],
  [/^\/dashboard\/pedidos-cidade/, "Pedidos na cidade"],
  [/^\/dashboard\/pedidos/, "Pedidos de moradia"],
  [/^\/dashboard\/conta\/perfil/, "Perfil"],
  [/^\/dashboard\/conta\/seguranca/, "Senha e segurança"],
  [/^\/dashboard\/conta\/notificacoes/, "Notificações"],
  [/^\/dashboard\/notificacoes/, "Notificações"],
  [/^\/dashboard\/conta\/ajuda/, "Ajuda e contato"],
  [/^\/dashboard\/conta\/excluir/, "Excluir conta"],
  [/^\/dashboard\/conta\/taxas-e-pagamentos/, TITULO_TAXAS_E_PAGAMENTOS], // menu, tela 10
  [/^\/dashboard\/conta\/documentos-e-verificacao/, TITULO_DOCUMENTOS_E_VERIFICACAO], // menu, tela 12
  [/^\/dashboard\/conta\/dados-fiscais/, TITULO_DADOS_FISCAIS], // menu, tela 13
  [/^\/dashboard\/conta/, "Conta"],
  [/^\/dashboard\/verificacoes/, TITULO_MINHAS_VERIFICACOES], // menu, tela 5 (antes da regra do fluxo, que a apanharia)
  [/^\/dashboard\/verificacao/, "Verificação"],
  [/^\/dashboard\/ferramentas/, "Ferramentas"],
  [/^\/dashboard\/assinatura/, "Plano"],
  [/^\/dashboard\/indicacoes/, "Indicações"],
  [/^\/dashboard\/fechamento/, "Fechamento"],
  [/^\/dashboard\/contratos/, "Contratos"],
  [/^\/dashboard\/locacoes/, "Minha estadia"],
  [/^\/dashboard\/solicitacoes/, "Solicitações"],
  [/^\/dashboard\/servicos/, "Serviços"],
  [/^\/dashboard\/buscas/, "Buscas salvas"],
  [/^\/dashboard\/propostas/, "Propostas"],
  [/^\/dashboard\/ganhos/, "Ganhos"],
  [/^\/dashboard\/garantias/, "Caução"],
  [/^\/dashboard\/recibos/, "Recibos e documentos"],
  [/^\/dashboard\/orcamentos/, "Orçamentos"],
  [/^\/admin\/documentos/, "Documentos"],
  [/^\/admin\/atendimento/, "Atendimento"],
  [/^\/admin\/socios/, "Caixa dos Sócios"],
  [/^\/admin\/parceiros/, "Parceiros"],
  [/^\/admin\/fotografos/, "Fotógrafos"],
  [/^\/admin\/financeiro/, "Financeiro"],
  [/^\/admin\/marketing/, "Marketing"],
  [/^\/admin\/pedidos/, "Moderar pedidos"],
  [/^\/admin\/?$/, "Admin"],
  [/^\/admin/, "Equipe"],
  [/^\/buscar/, "Buscar"],
  [/^\/imoveis\//, "Anúncio"],
  [/^\/pedidos\/novo/, "Novo pedido de moradia"],
  [/^\/termos/, "Termos de uso"],
  [/^\/privacidade/, "Privacidade"],
];

/**
 * O título do cabeçalho curto. E1421 (mockup e1421-cabecalhos-estadia): numa tela de aba, o nome é o da aba (ou subaba)
 * DO PAPEL de quem está nela — o mesmo endereço pode ter nomes diferentes por papel (/dashboard/contratos: "Contrato"
 * para o morador, "Contratos" para o dono). Sem as abas do papel, vale a lista por endereço.
 */
export function tituloDaTelaApp(pathname: string, abas?: readonly AbaPainel[]): string {
  const p = pathname.replace(/\/+$/, "") || "/";
  const daAba = (abas ?? []).flatMap((a) => (a.subabas?.length ? a.subabas : [a])).find((i) => !i.href.includes("#") && i.href.split("?")[0] === p);
  if (daAba && p !== "/dashboard") return daAba.rotulo;
  for (const [re, t] of TITULOS_APP) if (re.test(pathname)) return t;
  return "Viva Nomads";
}

/** Abas e subabas do app (sem botão Voltar no cabeçalho — E1421: subaba também é destino); o painel /admin também é raiz. */
export function ehAbaRaizApp(pathname: string): boolean {
  const p = pathname.replace(/\/+$/, "") || "/";
  if (p === "/admin") return true;
  const hrefs = [...ABAS_MORADOR, ...ABAS_PROPRIETARIO, ...ABAS_PARCEIRO].flatMap((a) => [a.href, ...(a.subabas ?? []).map((s) => s.href)]);
  return hrefs.some((h) => h.split(/[?#]/)[0] === p);
}

/** Telas /admin/* (exceto o painel): o Voltar do app leva sempre ao painel /admin, não ao histórico. */
export function voltaParaAdmin(pathname: string): boolean {
  return pathname.startsWith("/admin/");
}

/**
 * Telas de FLUXO escondem a barra inferior (seção 2.1): filtros, candidatar-se,
 * conversa, anunciar imóvel, qualificação e fechamento. Mostram cabeçalho de
 * fluxo (voltar + ação) em vez da barra.
 */
export function isFlowRoute(pathname: string): boolean {
  return (
    pathname.startsWith("/dashboard/imoveis/novo") ||
    /^\/dashboard\/imoveis\/[^/]+\/editar/.test(pathname) ||
    pathname.startsWith("/qualificar") ||
    pathname.startsWith("/dashboard/fechamento") ||
    /^\/imoveis\/[^/]+\/candidatar/.test(pathname)
  );
}
