"use client";

import { useEffect, useRef, useState } from "react";
import {
  BadgeCheck,
  Bell,
  Building2,
  ChevronRight,
  CircleHelp,
  ClipboardList,
  House,
  KeyRound,
  LogOut,
  Menu,
  MessageSquare,
  Plus,
  Search,
  ShieldCheck,
  UserRound,
  Users,
  Wallet,
  Wrench,
  X,
} from "lucide-react";
import { ABAS_POR_PAPEL, papelDaBarra } from "@/lib/nav-mobile";
import { ENTRAR_VISITANTE, MENU_VISITANTE, type ContadorMenu, type IconeMenuUnico, type ItemMenuUnico, type MenuUnico } from "@/lib/menu-unico/menu-unico";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

const ICONES: Record<IconeMenuUnico, React.ComponentType<{ className?: string }>> = {
  inicio: House,
  moradia: KeyRound,
  imoveis: Building2,
  dinheiro: Wallet,
  avaliador: BadgeCheck,
  mensagens: MessageSquare,
  ferramentas: Wrench,
  anunciar: Plus,
  conta: UserRound,
  ajuda: CircleHelp,
  equipe: ShieldCheck,
  sair: LogOut,
  buscar: Search,
  pedir: ClipboardList,
  proprietarios: Building2,
  avaliadores: BadgeCheck,
  comoFunciona: Users,
};

export interface PessoaDaCasca {
  nome: string;
  iniciais: string;
  papeis: string;
  modo: "owner" | "tenant";
  parceiroAprovado: boolean;
}

interface Tela {
  rotulo: string;
  href: string;
}

/**
 * E1427 — a casca do menu único (protótipo; a construção é o 1.º item de 16/12). Faixa curta em cima (sino · nome da
 * tela · foto · ≡; sem sessão: logótipo · Entrar · ≡), o MESMO painel pela direita no celular e no computador (cartão da
 * pessoa no topo, grupos que abrem no sítio, Conta e Ajuda, Sair), e a barra de baixo com as 5 abas de trabalho do papel
 * da tela aberta (sem aba Conta; o visitante não tem barra). A foto leva ao Perfil e não abre o menu.
 */
export function CascaMenuUnico({
  pessoa,
  menu,
  contagens,
  telaInicial,
  abertoInicial,
  grupoInicial,
}: {
  pessoa: PessoaDaCasca | null;
  menu: MenuUnico | null;
  contagens: Record<ContadorMenu, number>;
  telaInicial: Tela;
  abertoInicial: boolean;
  grupoInicial: string | null;
}) {
  const [tela, setTela] = useState<Tela>(telaInicial);
  const [aberto, setAberto] = useState(abertoInicial);
  const [grupo, setGrupo] = useState<string | null>(grupoInicial);
  const fechar = useRef<HTMLButtonElement>(null);
  const abrir = useRef<HTMLButtonElement>(null);

  const jaAbriu = useRef(false);
  useEffect(() => {
    // Fechado (X, Esc, véu ou folha): o foco volta ao ≡ que abriu o menu.
    if (!aberto) {
      if (jaAbriu.current) abrir.current?.focus();
      return;
    }
    jaAbriu.current = true;
    fechar.current?.focus();
    const tecla = (e: KeyboardEvent) => {
      if (e.key === "Escape") setAberto(false);
    };
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  }, [aberto]);

  const ir = (t: Tela) => {
    setTela(t);
    setAberto(false);
  };
  const caminho = tela.href.split("#")[0].split("?")[0];
  const papel = pessoa ? papelDaBarra({ admin: false, modo: pessoa.modo, parceiroAprovado: pessoa.parceiroAprovado, pathname: caminho }) : null;
  const barra = papel ? ABAS_POR_PAPEL[papel] : [];
  const numero = (k?: string) => (k && k in contagens ? contagens[k as ContadorMenu] : 0);

  return (
    <div className="flex min-h-dvh flex-col bg-surface" data-testid="mu-casca" data-papel-barra={papel ?? ""}>
      <header className="sticky top-0 z-30 flex h-11 items-center gap-1 border-b border-line bg-white px-2 lg:h-14 lg:gap-2 lg:px-4" data-testid="mu-faixa">
        <span className={cn("pl-1 font-title text-base font-semibold text-forest", pessoa ? "hidden lg:inline" : "mr-auto")}>Viva Nomads</span>
        <span className="mr-auto hidden h-10 w-full max-w-sm items-center rounded-full border border-line px-4 text-sm text-muted lg:ml-4 lg:flex">Buscar por cidade ou bairro</span>
        {pessoa ? (
          <>
            <button type="button" onClick={() => ir({ rotulo: "Notificações", href: "/dashboard/notificacoes" })} aria-label={`Avisos, ${contagens.avisos} não lidos`} className="relative grid size-11 place-items-center rounded-lg text-ink lg:order-1" data-testid="mu-sino">
              <Bell className="h-6 w-6" aria-hidden />
              <span className="absolute right-1 top-1 grid min-h-4 min-w-4 place-items-center rounded-full bg-forest px-1 text-xs font-semibold text-white">{contagens.avisos}</span>
            </button>
            <p className="min-w-0 flex-1 truncate text-center font-title text-base font-semibold text-ink lg:hidden" data-testid="mu-titulo">
              {tela.rotulo}
            </p>
            <button type="button" onClick={() => ir({ rotulo: "Perfil", href: menu?.perfil ?? "/dashboard/conta/perfil" })} aria-label="Perfil" className="grid size-11 place-items-center rounded-lg lg:order-2" data-testid="mu-foto">
              <span className="grid size-8 place-items-center rounded-full bg-sage-200 text-xs font-semibold text-forest-700">{pessoa.iniciais}</span>
            </button>
          </>
        ) : (
          <button type="button" onClick={() => ir({ rotulo: "Entrar", href: ENTRAR_VISITANTE.href })} className="min-h-11 rounded-full border border-forest px-4 text-sm font-semibold text-forest" data-testid="mu-entrar">
            Entrar
          </button>
        )}
        <button
          ref={abrir}
          type="button"
          onClick={() => setAberto(true)}
          aria-label="Abrir o menu"
          aria-expanded={aberto}
          aria-controls="mu-painel"
          className="grid size-11 place-items-center rounded-lg text-ink lg:order-3"
          data-testid="mu-abrir-menu"
        >
          <Menu className="h-6 w-6" aria-hidden />
        </button>
      </header>

      <main className="mx-auto w-full max-w-3xl flex-1 p-4 lg:p-8" data-testid="mu-conteudo" data-tela={tela.href}>
        <h1 className="font-title text-2xl font-semibold text-ink">{tela.rotulo}</h1>
        <div className="mt-4 rounded-xl border border-line bg-white p-4">
          <p className="text-sm text-muted">Aqui abre a tela “{tela.rotulo}”. O menu está sempre a um toque, no ≡ em cima, à direita.</p>
        </div>
      </main>

      {barra.length > 0 && (
        <nav aria-label="Barra de baixo" className="sticky bottom-0 z-20 grid auto-cols-fr grid-flow-col border-t border-line bg-white px-1 pb-2 pt-1 lg:hidden" data-testid="mu-barra">
          {barra.map((t) => {
            const Icone = t.icon;
            // A aba acende pelo endereço inteiro (as do avaliador são âncoras da mesma página) ou pelas subabas dela.
            const atual = t.href === tela.href || (!t.href.includes("#") && (t.href === caminho || (t.ativoEm ?? []).some((a) => caminho === a.split("?")[0] || caminho.startsWith(a.split("?")[0] + "/"))));
            const n = numero(t.badge);
            return (
              <button
                key={t.href}
                type="button"
                onClick={() => ir({ rotulo: t.label, href: t.href })}
                aria-current={atual ? "page" : undefined}
                className={cn("relative flex min-h-12 flex-col items-center justify-center gap-1 text-xs", atual ? "font-semibold text-forest" : "text-muted")}
                data-testid="mu-aba"
              >
                <Icone className="h-6 w-6" aria-hidden />
                {t.label}
                {n > 0 && <span className="absolute left-1/2 top-0 ml-2 grid min-h-4 min-w-4 place-items-center rounded-full bg-forest px-1 text-xs font-semibold text-white">{n}</span>}
              </button>
            );
          })}
        </nav>
      )}

      {aberto && <div className="fixed inset-0 z-40 bg-ink/40" onClick={() => setAberto(false)} aria-hidden data-testid="mu-veu" />}
      <div
        id="mu-painel"
        role="dialog"
        aria-modal="true"
        aria-label="Menu"
        hidden={!aberto}
        className="fixed inset-y-0 right-0 z-50 w-5/6 max-w-sm overflow-y-auto bg-surface"
        data-testid="mu-painel"
      >
        <div className="flex justify-end p-2">
          <button ref={fechar} type="button" onClick={() => setAberto(false)} aria-label="Fechar o menu" className="grid size-11 place-items-center rounded-lg text-ink" data-testid="mu-fechar">
            <X className="h-6 w-6" aria-hidden />
          </button>
        </div>
        <div className="grid gap-3 px-3 pb-6">
          {pessoa && menu ? (
            <>
              <button type="button" onClick={() => ir({ rotulo: "Perfil", href: menu.perfil })} className="flex min-h-11 w-full items-center gap-3 rounded-xl border border-line bg-white p-3 text-left" data-testid="mu-cartao-perfil">
                <span className="grid size-12 shrink-0 place-items-center rounded-full bg-sage-200 font-semibold text-forest-700">{pessoa.iniciais}</span>
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold text-ink">{pessoa.nome}</span>
                  <span className="block text-sm text-muted">Ver perfil · {pessoa.papeis}</span>
                </span>
                <ChevronRight className="h-4 w-4 text-muted" aria-hidden />
              </button>
              <Grupo itens={menu.trabalho} aberto={grupo} alternar={setGrupo} ir={ir} numero={numero} testId="mu-lista-trabalho" />
              <Grupo itens={menu.pessoal} aberto={grupo} alternar={setGrupo} ir={ir} numero={numero} testId="mu-lista-pessoal" />
              <Grupo itens={[menu.sair]} aberto={null} alternar={setGrupo} ir={ir} numero={numero} testId="mu-lista-sair" />
            </>
          ) : (
            <>
              <Grupo itens={MENU_VISITANTE} aberto={null} alternar={setGrupo} ir={ir} numero={numero} testId="mu-lista-visitante" />
              <Button type="button" onClick={() => ir({ rotulo: "Entrar", href: ENTRAR_VISITANTE.href })} className="w-full" data-testid="mu-entrar-menu">
                {ENTRAR_VISITANTE.rotulo}
              </Button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function Grupo({
  itens,
  aberto,
  alternar,
  ir,
  numero,
  testId,
}: {
  itens: readonly ItemMenuUnico[];
  aberto: string | null;
  alternar: (id: string | null) => void;
  ir: (t: Tela) => void;
  numero: (k?: string) => number;
  testId: string;
}) {
  return (
    <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-white" data-testid={testId}>
      {itens.map((i) => {
        const Icone = ICONES[i.icone];
        const temFilhos = !!i.filhos?.length;
        const estaAberto = temFilhos && aberto === i.id;
        const n = numero(i.contador);
        return (
          <li key={i.id}>
            <button
              type="button"
              onClick={() => (temFilhos ? alternar(estaAberto ? null : i.id) : i.href ? ir({ rotulo: i.rotulo, href: i.href }) : ir({ rotulo: "Página inicial", href: "/" }))}
              aria-expanded={temFilhos ? estaAberto : undefined}
              className="flex min-h-12 w-full items-center gap-3 px-3 py-2 text-left"
              data-testid={temFilhos ? `mu-grupo-${i.id}` : "mu-item"}
              data-href={i.href}
            >
              <Icone className={cn("h-5 w-5 shrink-0", i.acao === "sair" ? "text-red-700" : "text-forest")} aria-hidden />
              <span className="min-w-0 flex-1">
                <span className={cn("block font-semibold", i.acao === "sair" ? "text-red-700" : "text-ink")}>{i.rotulo}</span>
                {i.descricao && <span className="block text-sm text-muted">{i.descricao}</span>}
              </span>
              {n > 0 && <span className="rounded-full bg-sage-100 px-2 text-xs font-semibold text-forest">{n}</span>}
              {i.acao !== "sair" && <ChevronRight className={cn("h-4 w-4 shrink-0 text-muted", estaAberto && "rotate-90")} aria-hidden />}
            </button>
            {estaAberto && (
              <ul className="divide-y divide-line border-t border-line bg-surface" data-testid={`mu-filhos-${i.id}`}>
                {i.filhos!.map((f) => {
                  const nf = numero(f.contador);
                  return (
                    <li key={f.id}>
                      <button type="button" onClick={() => ir({ rotulo: f.rotulo, href: f.href })} className="flex min-h-11 w-full items-center gap-3 py-2 pl-12 pr-3 text-left text-ink" data-testid="mu-folha" data-href={f.href}>
                        <span className="min-w-0 flex-1">{f.rotulo}</span>
                        {nf > 0 && <span className="rounded-full bg-sage-100 px-2 text-xs font-semibold text-forest">{nf}</span>}
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </li>
        );
      })}
    </ul>
  );
}
