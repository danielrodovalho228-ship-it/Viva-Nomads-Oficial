"use client";

import { forwardRef, useState } from "react";
import Link from "@/components/ui/link";
import {
  ArrowUpRight,
  BadgeCheck,
  BedDouble,
  Bell,
  BriefcaseBusiness,
  Building2,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  CircleHelp,
  ClipboardList,
  FilePenLine,
  FolderSearch,
  Heart,
  House,
  HousePlus,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageCircle,
  Phone,
  Search,
  SearchCheck,
  Settings,
  ShieldCheck,
  Star,
  UserRound,
  Users,
  Wallet,
  X,
} from "lucide-react";
import { Button, ButtonLink } from "@/components/ui/button";
import { FotoDoAvatar } from "@/components/ui/foto-do-avatar";
import { Logo } from "@/components/ui/logo";
import { rostoDoAvatar } from "@/lib/avatar";
import { ENTRAR_VISITANTE, MENU_VISITANTE, ehExterno, ehPerfilAtual, itemAtualDoMenu, type IconeMenuUnico, type ItemMenuUnico, type MenuUnico } from "@/lib/menu-unico/menu-unico";
import { ESTILO_CASCA } from "@/lib/menu-unico/casca-estilo";
import { cn } from "@/lib/utils";

/*
  E1427 — as PEÇAS do menu único (faixa, painel e barra de baixo), as mesmas no protótipo do laboratório e na casca real.
  O desenho é o das capturas aprovadas (docs/capturas/e1427-menu-unico): a trava de fidelidade (t2472) compara o protótipo,
  montado com estas peças, e a t2404 compara a casca real nas mesmas regiões. Mudar uma classe aqui muda as duas.

  Um destino é um link de verdade na casca (`irPara` ausente) e um botão no protótipo (`irPara` presente: troca a tela
  de ensaio sem sair da rota). As classes são as mesmas nos dois.
*/

/**
 * E1487 variante A: os nomes das abas trocaram depois de a tela abrir (troca de modo)? Só então o nome novo entra a
 * esmaecer (a transição do mockup A) — no primeiro desenho, nada anima.
 */
function useNomesTrocaram(nomes: string): boolean {
  const [primeiros] = useState(nomes);
  return nomes !== primeiros;
}

export const ICONES_MENU_UNICO: Record<IconeMenuUnico, React.ComponentType<{ className?: string }>> = {
  pedidosMoradia: SearchCheck,
  ferramentas: BriefcaseBusiness,
  editar: FilePenLine,
  imoveis: House,
  favoritos: Heart,
  buscas: FolderSearch,
  conta: UserRound,
  anunciar: HousePlus,
  fale: Phone,
  avaliar: Star,
  configuracoes: Settings,
  avaliador: BadgeCheck,
  equipe: ShieldCheck,
  sair: LogOut,
  buscar: Search,
  pedir: ClipboardList,
  proprietarios: Building2,
  avaliadores: BadgeCheck,
  comoFunciona: Users,
  ajuda: CircleHelp,
  // E1487 (v3.1): o Início único e os grupos novos.
  inicio: LayoutDashboard,
  moradia: BedDouble,
  dinheiro: Wallet,
  mensagens: MessageCircle,
};

export interface Tela {
  rotulo: string;
  href: string;
}

/** Quem está no topo do painel e na bolinha da faixa. */
export interface PessoaDoMenu {
  nome: string;
  /** Linha do cartão: "Ver perfil · <papeis>". */
  papeis: string;
  /** Foto de perfil (opcional): sem ela, as iniciais (o Avatar da casa). */
  foto?: string | null;
}

/** Um destino: link (casca) ou botão (protótipo), com as mesmas classes. */
const Destino = forwardRef<
  HTMLElement,
  { tela: Tela; irPara?: (t: Tela) => void; className: string; children: React.ReactNode; "aria-label"?: string; "aria-current"?: "page"; "data-testid"?: string; "data-href"?: string; onNavegar?: (e: React.MouseEvent) => void }
>(
  function Destino({ tela, irPara, className, children, onNavegar, ...resto }, ref) {
    if (irPara)
      return (
        <button ref={ref as React.Ref<HTMLButtonElement>} type="button" onClick={() => irPara(tela)} className={className} {...resto}>
          {children}
        </button>
      );
    // Fora do site (a loja do aplicativo): abre noutra aba.
    if (ehExterno(tela.href))
      return (
        <a ref={ref as React.Ref<HTMLAnchorElement>} href={tela.href} target="_blank" rel="noopener noreferrer" onClick={onNavegar} className={className} {...resto}>
          {children}
        </a>
      );
    return (
      <Link ref={ref as React.Ref<HTMLAnchorElement>} href={tela.href} prefetch={false} onClick={onNavegar} className={className} {...resto}>
        {children}
      </Link>
    );
  },
);

/**
 * A bolinha da foto: 34 px na faixa, 52 px no cartão (SEQ-3 e SEQ-10, o #0E7C86 do mockup com as iniciais brancas a 800).
 * Sem foto: as iniciais (sem nome: a silhueta).
 */
function Bolinha({ pessoa, tamanho }: { pessoa: PessoaDoMenu; tamanho: "faixa" | "cartao" }) {
  const rosto = rostoDoAvatar(pessoa.nome);
  return (
    <span className={cn(ESTILO_CASCA.bolinha, tamanho === "faixa" ? ESTILO_CASCA.bolinhaFaixa : ESTILO_CASCA.bolinhaCartao)} data-testid="mu-bolinha" data-rosto={rosto.tipo}>
      {rosto.tipo === "silhueta" ? <UserRound className="h-3/5 w-3/5" strokeWidth={1.75} aria-hidden /> : <span aria-hidden>{rosto.texto}</span>}
      {pessoa.foto && <FotoDoAvatar key={pessoa.foto} src={pessoa.foto} />}
    </span>
  );
}

/** O número do sino (o mesmo "9+" do resto da casa). */
export function rotuloDoSino(n: number): string | null {
  if (!n || n < 0) return null;
  return n > 9 ? "9+" : String(n);
}

/**
 * A FAIXA curta de cima (44 px no celular, 56 px no computador). Com sessão: sino com o contador · nome da tela · foto · ≡.
 * Sem sessão: logótipo · Entrar · ≡. No computador, o logótipo e a busca à esquerda. A foto leva ao Perfil e NÃO abre o
 * menu; só o ≡ abre.
 */
export function FaixaMenuUnico({
  pessoa,
  titulo,
  avisos,
  sino,
  perfil,
  aberto,
  onAbrir,
  irPara,
  abrirRef,
  abas,
  semBusca,
  comLogo,
  className,
}: {
  pessoa: PessoaDoMenu | null;
  titulo: string;
  avisos: number;
  /** O sino da casca (abre os avisos). Sem ele, o sino é o link para as notificações (protótipo). */
  sino?: React.ReactNode;
  perfil: string;
  aberto: boolean;
  onAbrir: () => void;
  irPara?: (t: Tela) => void;
  abrirRef?: React.Ref<HTMLButtonElement>;
  /**
   * E1488 (coordenador, 14/12): no computador (≥ 1024 px), com sessão, as 5 abas de trabalho do papel ativo, logo depois
   * do logótipo — a MESMA lista da barra de baixo do celular (abas-painel.ts, pelo hook useBarraDoPapel). A faixa não
   * escreve nenhum nome. Abaixo de 1024 px a faixa fica a v3.1 (sem abas); sem sessão, nenhuma aba.
   */
  abas?: readonly AbaDaBarra[];
  /**
   * E1489 (emenda do Daniel; precisões do coordenador): a página tem a sua busca (declarada em src/lib/busca-propria.ts).
   * A faixa fica sem a caixa de busca e sem o ícone; as abas (a aba Buscar incluída) ficam. Abaixo de 1024 px a caixa
   * e o ícone já não aparecem, por isso no celular nada muda.
   */
  semBusca?: boolean;
  /**
   * SEQ-1 (seguimento da casca, 16/12): a tela tem a sua cabeça (voltar e título) — as telas da Conta e as próprias do
   * menu (lib/menu-unico/faixa-com-logo.ts). A faixa leva o logótipo à esquerda em todas as larguras e nenhum título.
   */
  comLogo?: boolean;
  className?: string;
}) {
  const n = rotuloDoSino(avisos);
  const comAbas = !!(pessoa && abas && abas.length > 0);
  const abasTrocaram = useNomesTrocaram((abas ?? []).map((a) => a.rotulo).join("|"));
  // Sem sessão, ou numa tela com cabeça própria (SEQ-1), o logótipo fica à vista no celular e empurra o resto à direita.
  const logoNoCelular = !pessoa || comLogo;
  const classeLogo = cn("pl-1 font-title text-base font-semibold text-forest", logoNoCelular ? cn("mr-auto", pessoa && "lg:mr-0") : "hidden lg:inline");
  return (
    <header className={cn("sticky top-0 z-30 flex h-11 items-center gap-1 border-b border-line bg-white px-2 lg:h-14 lg:gap-2 lg:px-4 print:hidden", className)} data-testid="mu-faixa">
      {/* No protótipo, o logótipo e a busca são só desenho (como nas capturas); na casca, links de verdade. */}
      {irPara ? (
        <span className={classeLogo}>Viva Nomads</span>
      ) : (
        // E1484 (Daniel, 14/12): o logo oficial (símbolo e nome), e não o nome solto em texto verde. No celular, a âncora
        // tem 44 px de altura (E1046, t1699; grupo C do lab de 16/12).
        <Logo href="/" prefetch={false} testId="mu-logo" className={cn("pl-1", logoNoCelular ? cn("min-h-11 mr-auto", pessoa && "lg:mr-0") : "hidden lg:inline-flex")} />
      )}
      {pessoa && abas && abas.length > 0 && (
        <nav aria-label="Abas de trabalho" className="ml-2 hidden h-full min-w-0 items-stretch gap-1 lg:flex xl:ml-4 xl:gap-2" data-testid="mu-faixa-abas">
          {abas.map((a) => {
            const contagem = rotuloDoSino(a.contagem);
            return (
              <Destino
                key={a.href}
                tela={{ rotulo: a.rotulo, href: a.href }}
                irPara={irPara}
                aria-label={a.descricao}
                aria-current={a.atual ? "page" : undefined}
                className={cn(
                  "relative inline-flex items-center gap-1 whitespace-nowrap border-b-2 px-2",
                  ESTILO_CASCA.abaDaFaixa,
                  a.atual ? "border-forest font-semibold text-forest" : ESTILO_CASCA.abaDaFaixaInativa,
                )}
                data-testid="mu-faixa-aba"
              >
                <span key={a.rotulo} className={cn(abasTrocaram && "vn-troca-de-modo-esmaece")}>
                  {a.rotulo}
                </span>
                {contagem && <span className="grid min-h-4 min-w-4 place-items-center rounded-full bg-forest px-1 text-xs font-semibold text-white">{contagem}</span>}
              </Destino>
            );
          })}
        </nav>
      )}
      {!semBusca &&
        (irPara ? (
          <span className={comAbas ? CLASSE_BUSCA_COM_ABAS : CLASSE_BUSCA}>Buscar por cidade ou bairro</span>
        ) : (
          <Link href="/buscar" prefetch={false} className={comAbas ? CLASSE_BUSCA_COM_ABAS : CLASSE_BUSCA} data-testid="mu-busca">
            Buscar por cidade ou bairro
          </Link>
        ))}
      {/* E1489: sem a busca da faixa, um espaço empurra o sino, a foto e o ≡ para a direita, como a caixa fazia. */}
      {semBusca && <span aria-hidden className="hidden flex-1 lg:block" />}
      {comAbas && !semBusca && (
        // E1488: entre 1024 e 1279 px a caixa de busca passa a ícone, para as 5 abas caberem sem se encavalarem.
        <Destino tela={{ rotulo: "Buscar por cidade ou bairro", href: "/buscar" }} irPara={irPara} aria-label="Buscar por cidade ou bairro" className="ml-auto hidden size-11 place-items-center rounded-lg text-ink lg:grid xl:hidden" data-testid="mu-busca-icone">
          <Search className="h-6 w-6" aria-hidden />
        </Destino>
      )}
      {pessoa ? (
        <>
          {sino ?? (
            <Destino
              tela={{ rotulo: "Notificações", href: "/dashboard/notificacoes" }}
              irPara={irPara}
              aria-label={n ? `Notificações: ${avisos} não lidas` : "Notificações"}
              className="relative grid size-11 place-items-center rounded-lg lg:order-1"
              data-testid="mu-sino"
            >
              <CirculoDoSino contagem={n} />
            </Destino>
          )}
          {/* SEQ-1: numa tela com cabeça própria a faixa não repete o título (o logótipo está à esquerda). */}
          {!comLogo && (
            <p className="min-w-0 flex-1 truncate text-center font-title text-base font-semibold text-ink lg:hidden" data-testid="mu-titulo">
              {titulo}
            </p>
          )}
          <Destino tela={{ rotulo: "Perfil", href: perfil }} irPara={irPara} aria-label="Perfil" className="grid size-11 place-items-center rounded-lg lg:order-2" data-testid="mu-foto">
            <Bolinha pessoa={pessoa} tamanho="faixa" />
          </Destino>
        </>
      ) : (
        <Destino tela={{ rotulo: "Entrar", href: ENTRAR_VISITANTE.href }} irPara={irPara} className="inline-flex min-h-11 items-center rounded-full border border-forest px-4 text-sm font-semibold text-forest" data-testid="mu-entrar">
          Entrar
        </Destino>
      )}
      <button
        ref={abrirRef}
        type="button"
        onClick={onAbrir}
        aria-label="Abrir o menu"
        aria-expanded={aberto}
        aria-controls="mu-painel"
        className="grid size-11 place-items-center rounded-lg lg:order-3"
        data-testid="mu-abrir-menu"
      >
        {/* SEQ-4: o ≡ do mockup, num quadrado de 38 px #0B5136 (a área de toque é a do botão, 44 px). */}
        <span className={ESTILO_CASCA.menuQuadrado} data-testid="mu-abrir-menu-quadrado">
          <Menu className={ESTILO_CASCA.menuIcone} strokeWidth={2.2} aria-hidden />
        </span>
      </button>
    </header>
  );
}

const CLASSE_BUSCA = "mr-auto hidden h-10 w-full max-w-sm items-center rounded-full border border-line px-4 text-sm text-muted lg:ml-4 lg:flex";
/** E1488: com as abas na faixa, a caixa encosta à direita (antes do sino) e só aparece a partir de 1280 px (xl). */
const CLASSE_BUSCA_COM_ABAS = "ml-auto hidden h-10 min-w-0 max-w-xs flex-1 items-center truncate rounded-full border border-line px-4 text-sm text-muted xl:flex";

/** A classe do sino da faixa (a casca dá-a ao sino dos avisos, para ficar igual ao mockup): a área de toque de 44 px. */
export const CLASSE_SINO_FAIXA = "relative grid size-11 place-items-center rounded-lg";

/**
 * SEQ-2: o desenho do sino do mockup — um círculo de 34 px com borda, o traço do sino a tinta e o contador #C2410C. O
 * mesmo no protótipo e no sino dos avisos da casca (components/painel/sino-avisos.tsx).
 */
export function CirculoDoSino({ contagem, testIdContagem, prioridade }: { contagem: string | null; testIdContagem?: string; prioridade?: string }) {
  return (
    <span className={ESTILO_CASCA.sinoCirculo} data-testid="mu-sino-circulo">
      <Bell className={ESTILO_CASCA.sinoIcone} strokeWidth={1.9} aria-hidden />
      {contagem && (
        <span className={ESTILO_CASCA.sinoContagem} aria-hidden data-testid={testIdContagem} data-prioridade={prioridade}>
          {contagem}
        </span>
      )}
    </span>
  );
}

/**
 * O PAINEL lateral: abre pela direita, por cima da tela esmaecida, o mesmo no celular e no computador. Desenho do E1427
 * atualizado (mockups de 12/12 sobre os prints do Furnished Finder): painel branco; no topo o cartão do perfil (foto,
 * nome na cor da marca, "Ver perfil"); a lista PLANA com ícones escuros e texto grande, sem cartões de grupo; os grupos
 * abrem por dentro (um de cada vez), com os filhos alinhados com o texto e sem ícones; a marca de saída (↗) onde o mockup
 * a tem; Sair no fim e a versão centrada por baixo de tudo. Sem sessão: o menu do visitante e "Entrar ou criar conta".
 */
export function PainelMenuUnico({
  pessoa,
  menu,
  aberto,
  grupo,
  alternarGrupo,
  fechar,
  fecharRef,
  numero,
  irPara,
  aoTocar,
  seletor,
  modoDaLista,
  atual,
}: {
  pessoa: PessoaDoMenu | null;
  menu: MenuUnico | null;
  aberto: boolean;
  grupo: string | null;
  alternarGrupo: (id: string | null) => void;
  fechar: () => void;
  fecharRef?: React.Ref<HTMLButtonElement>;
  numero: (k?: string) => number;
  irPara?: (t: Tela) => void;
  /** A casca real: cada toque num destino passa por aqui antes de navegar (as Visões gerais gravam o modo). */
  aoTocar?: (href: string, e: React.MouseEvent) => void;
  /** E1487 variante A: o seletor de modo, logo abaixo do cartão do perfil (a casca real dá-o). */
  seletor?: React.ReactNode;
  /** E1487 variante A: o modo da lista; ao mudar, a lista nova entra com a transição do mockup (esmaece e desliza 14 px). */
  modoDaLista?: string;
  /** Cura da casca da Conta (SEQ, ponto 3): o endereço da página; o item dela vem marcado no menu aberto. */
  atual?: string | null;
}) {
  return (
    <>
      {aberto && <div className="fixed inset-0 z-50 bg-ink/40 print:hidden" onClick={fechar} aria-hidden data-testid="mu-veu" />}
      <div
        id="mu-painel"
        role="dialog"
        aria-modal="true"
        aria-label="Menu"
        hidden={!aberto}
        className={cn("fixed inset-y-0 right-0 z-[60] flex flex-col overflow-hidden bg-white print:hidden", ESTILO_CASCA.painel)}
        data-testid="mu-painel"
      >
        <div className="flex justify-end px-2 pt-2">
          <button ref={fecharRef} type="button" onClick={fechar} aria-label="Fechar o menu" className={cn("grid size-11 place-items-center rounded-lg", ESTILO_CASCA.fechar)} data-testid="mu-fechar">
            <X className="h-6 w-6" aria-hidden />
          </button>
        </div>
        {pessoa && menu ? (
          <>
            <Destino
              tela={{ rotulo: "Perfil", href: menu.perfil }}
              irPara={irPara}
              onNavegar={fechar}
              aria-current={atual && ehPerfilAtual(menu, atual) ? "page" : undefined}
              className={ESTILO_CASCA.cartao}
              data-testid="mu-cartao-perfil"
            >
              <Bolinha pessoa={pessoa} tamanho="cartao" />
              <span className="min-w-0 flex-1">
                <span className={ESTILO_CASCA.cartaoNome}>{pessoa.nome}</span>
                <span className={ESTILO_CASCA.cartaoVer}>Ver perfil</span>
              </span>
              <ChevronRight className={ESTILO_CASCA.cartaoSeta} aria-hidden />
            </Destino>
            {/* Como no mockup: o cartão fica preso em cima e a versão em baixo; só a lista rola. */}
            {seletor}
            <div key={modoDaLista} className={cn("min-h-0 flex-1 overflow-y-auto", modoDaLista && "vn-troca-de-modo")} data-testid="mu-rolagem" data-modo={modoDaLista}>
              <Lista itens={[...menu.itens, menu.sair]} aberto={grupo} alternar={alternarGrupo} irPara={irPara} fechar={fechar} numero={numero} aoTocar={aoTocar} atual={atual} testId="mu-lista" />
            </div>
            <p className={cn("shrink-0 px-4 pb-4 pt-3 text-center text-sm", ESTILO_CASCA.versao)} data-testid="mu-versao">
              {menu.versao}
            </p>
          </>
        ) : (
          <div className="grid min-h-0 flex-1 content-start gap-3 overflow-y-auto pb-6">
            <Lista itens={MENU_VISITANTE} aberto={null} alternar={alternarGrupo} irPara={irPara} fechar={fechar} numero={numero} testId="mu-lista-visitante" />
            <div className="px-4">
              {irPara ? (
                <Button type="button" onClick={() => irPara({ rotulo: "Entrar", href: ENTRAR_VISITANTE.href })} className="w-full" data-testid="mu-entrar-menu">
                  {ENTRAR_VISITANTE.rotulo}
                </Button>
              ) : (
                <ButtonLink href={ENTRAR_VISITANTE.href} onClick={fechar} className="w-full" data-testid="mu-entrar-menu">
                  {ENTRAR_VISITANTE.rotulo}
                </ButtonLink>
              )}
            </div>
          </div>
        )}
      </div>
    </>
  );
}

/** Uma linha da lista: ícone escuro de 24 px, texto grande, e à direita a marca de saída ou a seta do grupo (SEQ-8). */
const CLASSE_LINHA = ESTILO_CASCA.linha;
/** Um filho de grupo: alinhado com o texto das linhas (o lugar do ícone fica vazio), sem ícone (SEQ-8). */
const CLASSE_FILHO = ESTILO_CASCA.filho;
// O peso à parte: a marca do atual troca-o (não se soma a ele).
const PESO_LINHA = ESTILO_CASCA.pesoLinha;
const PESO_FILHO = ESTILO_CASCA.pesoFilho;

/**
 * Cura da casca da Conta (SEQ, ponto 3): a marca do item da tela atual no menu aberto, o `.on` do mockup aprovado. A
 * mesma marca que a barra de baixo dá à aba atual. Seguimento da casca (16/12): com o MU-7 alargado à casca, é o
 * #0B5136 a 800 do `.on` (antes, a cor da marca a 600, porque a trava MU-7 não deixava o tom sair do botão).
 */
export const MARCA_DO_ATUAL = ESTILO_CASCA.marcaDoAtual;

function Selo({ n }: { n: number }) {
  return n > 0 ? <span className="rounded-full bg-sage-100 px-2 text-xs font-semibold text-forest">{n}</span> : null;
}

function Lista({
  itens,
  aberto,
  alternar,
  irPara,
  fechar,
  numero,
  aoTocar,
  atual,
  testId,
}: {
  itens: readonly ItemMenuUnico[];
  aberto: string | null;
  alternar: (id: string | null) => void;
  irPara?: (t: Tela) => void;
  fechar: () => void;
  numero: (k?: string) => number;
  aoTocar?: (href: string, e: React.MouseEvent) => void;
  atual?: string | null;
  testId: string;
}) {
  const marcado = atual ? itemAtualDoMenu({ itens, sair: null }, atual) : null;
  return (
    <ul className="flex-1" data-testid={testId}>
      {itens.map((i) => {
        const tocar = (href: string, e: React.MouseEvent) => {
          aoTocar?.(href, e);
          fechar();
        };
        const Icone = ICONES_MENU_UNICO[i.icone];
        const temFilhos = !!i.filhos?.length;
        const estaAberto = temFilhos && aberto === i.id;
        const Seta = estaAberto ? ChevronUp : ChevronDown;
        const conteudo = (
          <>
            <Icone className={ESTILO_CASCA.iconeDaLinha} aria-hidden />
            <span className="min-w-0 flex-1">
              <span className="block">{i.rotulo}</span>
              {i.descricao && <span className={ESTILO_CASCA.descricao}>{i.descricao}</span>}
            </span>
            <Selo n={numero(i.contador)} />
            {i.saida && <ArrowUpRight className={ESTILO_CASCA.seta} aria-label="abre a página" data-testid="mu-saida" />}
            {temFilhos && <Seta className={ESTILO_CASCA.seta} aria-hidden />}
          </>
        );
        return (
          <li key={i.id}>
            {temFilhos || !i.href ? (
              <button
                type="button"
                onClick={() => (temFilhos ? alternar(estaAberto ? null : i.id) : undefined)}
                aria-expanded={temFilhos ? estaAberto : undefined}
                className={cn(CLASSE_LINHA, PESO_LINHA)}
                data-testid={temFilhos ? `mu-grupo-${i.id}` : "mu-item"}
              >
                {conteudo}
              </button>
            ) : (
              // E1427 produção: o Sair também é destino (a confirmação, tela 18), com o seu testid de sempre.
              <Destino
                tela={{ rotulo: i.rotulo, href: i.href }}
                irPara={irPara}
                onNavegar={(e) => tocar(i.href!, e)}
                aria-current={marcado?.id === i.id && !marcado.grupo ? "page" : undefined}
                className={cn(CLASSE_LINHA, marcado?.id === i.id && !marcado.grupo ? MARCA_DO_ATUAL : PESO_LINHA)}
                data-testid={i.id === "sair" ? "mu-sair" : "mu-item"}
                data-href={i.href}
              >
                {conteudo}
              </Destino>
            )}
            {estaAberto && (
              <ul data-testid={`mu-filhos-${i.id}`}>
                {i.filhos!.map((f) => (
                  <li key={f.id}>
                    <Destino
                      tela={{ rotulo: f.rotulo, href: f.href }}
                      irPara={irPara}
                      onNavegar={(e) => tocar(f.href, e)}
                      aria-current={marcado?.grupo === i.id && marcado.id === f.id ? "page" : undefined}
                      className={cn(CLASSE_FILHO, marcado?.grupo === i.id && marcado.id === f.id ? MARCA_DO_ATUAL : PESO_FILHO)}
                      data-testid="mu-folha"
                      data-href={f.href}
                    >
                      <span className="w-6 shrink-0" aria-hidden />
                      <span className="min-w-0 flex-1">{f.rotulo}</span>
                      <Selo n={numero(f.contador)} />
                      {f.saida && <ArrowUpRight className={ESTILO_CASCA.seta} aria-label="abre a página" data-testid="mu-saida" />}
                    </Destino>
                  </li>
                ))}
              </ul>
            )}
          </li>
        );
      })}
    </ul>
  );
}

/** Uma aba da barra de baixo (as 5 de trabalho do papel; nunca Conta nem Menu). */
export interface AbaDaBarra {
  href: string;
  rotulo: string;
  icone: React.ComponentType<{ className?: string }>;
  atual: boolean;
  contagem: number;
  descricao?: string;
}

/**
 * A BARRA DE BAIXO: só os botões de trabalho (Início, Buscar, Pedidos, Mensagens, Estadia para o morador; as do papel
 * para o dono e o avaliador). Sem aba Conta e sem aba Menu: o resto mora no ≡ da faixa.
 */
export function BarraMenuUnico({
  abas,
  irPara,
  className,
  rotulo = "Navegação principal",
  papel,
  areaDoAparelho,
}: {
  abas: readonly AbaDaBarra[];
  irPara?: (t: Tela) => void;
  className?: string;
  rotulo?: string;
  papel?: string;
  /** A barra encosta no fim da tela: soma a faixa de gestos do aparelho aos 8 px de baixo. */
  areaDoAparelho?: boolean;
}) {
  const nomesTrocaram = useNomesTrocaram(abas.map((t) => t.rotulo).join("|"));
  return (
    <nav
      aria-label={rotulo}
      data-papel={papel}
      className={cn("grid auto-cols-fr grid-flow-col border-t border-line bg-white px-1 pb-2 pt-1 max-[389px]:px-0 print:hidden", areaDoAparelho && "pb-[calc(0.5rem+env(safe-area-inset-bottom,0px))]", className)}
      data-testid="mu-barra"
    >
      {abas.map((t) => {
        const Icone = t.icone;
        const n = rotuloDoSino(t.contagem);
        return (
          <Destino
            key={t.href}
            tela={{ rotulo: t.rotulo, href: t.href }}
            irPara={irPara}
            aria-label={t.descricao}
            aria-current={t.atual ? "page" : undefined}
            className={cn("relative flex min-h-12 flex-col items-center justify-start", t.atual ? ESTILO_CASCA.abaAtual : ESTILO_CASCA.aba)}
            data-testid="mu-aba"
          >
            {/* SEQ-11: o ícone de 21 px e o rótulo #5D7280 (a aba atual #0B5136 a 800) do mockup. */}
            <Icone className={ESTILO_CASCA.abaIcone} aria-hidden />
            {/* 12 px como no mockup (a 390 px); abaixo de 390, 11 px (regra 75: nunca menos) e, abaixo de 360, o espaçamento
                justo — "Interessados" cabe inteiro na coluna de 64 px a 320 px (H2). E1425 (Pista 3, mordida do #4741): "Meus
                imóveis" não cabe numa linha a 320, 360 nem 390; parte no espaço em vez de cortar (nome inteiro, t2390/t643).
                Linha de 12 px e sem intervalo: ícone 24 + duas linhas 24 = os mesmos 48 px, a barra fica nos 61 px de
                --altura-abas (nada fixo por cima é tapado); a aba encosta em cima para os ícones ficarem alinhados. */}
            <span className={cn("block max-w-full text-center text-balance leading-3 max-[359px]:tracking-tighter", ESTILO_CASCA.abaRotulo)} data-rotulo>
              {/* E1487 variante A: o nome que mudou com o modo entra a esmaecer (a transição do mockup A). */}
              <span key={t.rotulo} className={cn(nomesTrocaram && "vn-troca-de-modo-esmaece")}>
                {t.rotulo}
              </span>
            </span>
            {n && <span className="absolute left-1/2 top-0 ml-2 grid min-h-4 min-w-4 place-items-center rounded-full bg-forest px-1 text-xs font-semibold text-white">{n}</span>}
          </Destino>
        );
      })}
    </nav>
  );
}
