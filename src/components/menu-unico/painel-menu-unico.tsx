"use client";

import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BadgeCheck,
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
import { Avatar } from "@/components/ui/avatar";
import { useMontado } from "@/lib/use-client-state";
import type {
  ContadorMenu,
  IconeMenuUnico,
  ItemMenuUnico,
  MenuUnico,
} from "@/lib/menu-unico/menu-unico";
import { cn } from "@/lib/utils";

const ICONES: Record<
  IconeMenuUnico,
  React.ComponentType<{ className?: string }>
> = {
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

export interface PessoaDoMenu {
  nome: string;
  foto: string | null;
  /** "Proprietário e morador" (lib/menu-unico/conta-do-menu.ts). */
  papeis: string;
}

/**
 * E1427 — o MENU ÚNICO (forma aprovada a 11/12; protótipo #4561). O ≡ e o painel que ele abre, o MESMO no celular e no
 * computador: entra pela direita, com o cartão da pessoa no topo (leva ao Perfil), os grupos de trabalho que abrem no
 * sítio, a Conta e a Ajuda, e Sair. Fecha no X, no Esc, no véu e ao navegar; o foco volta ao ≡.
 */
export function PainelMenuUnico({
  pessoa,
  menu,
  contagens,
  onSair,
}: {
  pessoa: PessoaDoMenu;
  menu: MenuUnico;
  contagens: Record<ContadorMenu, number>;
  onSair: () => void;
}) {
  const pathname = usePathname();
  const [aberto, setAberto] = useState(false);
  const [grupo, setGrupo] = useState<string | null>(null);
  const abrir = useRef<HTMLButtonElement>(null);
  const fechar = useRef<HTMLButtonElement>(null);
  const jaAbriu = useRef(false);
  // A casca tem uma faixa por largura (computador, celular e app): cada painel com o seu id.
  const idPainel = useId();

  // Navegou (folha tocada ou voltar do navegador): o painel fecha.
  const [caminho, setCaminho] = useState(pathname);
  if (caminho !== pathname) {
    setCaminho(pathname);
    setAberto(false);
  }

  useEffect(() => {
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

  // O painel vai para o <body>: o cabeçalho público e o do app são `sticky` com z-index (um contexto de empilhamento) e a
  // barra de baixo ficava por cima do painel.
  const montado = useMontado();
  const numero = (k?: ContadorMenu) => (k ? (contagens[k] ?? 0) : 0);
  const sair = () => {
    setAberto(false);
    onSair();
  };

  return (
    <>
      <button
        ref={abrir}
        type="button"
        onClick={() => setAberto(true)}
        aria-label="Abrir o menu"
        aria-haspopup="dialog"
        aria-expanded={aberto}
        aria-controls={idPainel}
        className="grid size-11 place-items-center rounded-lg text-ink hover:bg-surface-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest"
        data-testid="abrir-menu-unico"
      >
        <Menu className="h-6 w-6" aria-hidden />
      </button>

      {montado &&
        createPortal(
          <>
            {aberto && (
              <div
                className="fixed inset-0 z-[60] bg-ink/40"
                onClick={() => setAberto(false)}
                aria-hidden
                data-testid="menu-unico-veu"
              />
            )}
            <div
              id={idPainel}
              role="dialog"
              aria-modal="true"
              aria-label="Menu"
              hidden={!aberto}
              className="fixed inset-y-0 right-0 z-[70] w-5/6 max-w-sm overflow-y-auto overscroll-contain bg-surface pb-[env(safe-area-inset-bottom)] text-left"
              data-testid="menu-unico-painel"
            >
              <div className="flex justify-end p-2">
                <button
                  ref={fechar}
                  type="button"
                  onClick={() => setAberto(false)}
                  aria-label="Fechar o menu"
                  className="grid size-11 place-items-center rounded-lg text-ink hover:bg-surface-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest"
                  data-testid="menu-unico-fechar"
                >
                  <X className="h-6 w-6" aria-hidden />
                </button>
              </div>
              <div className="grid gap-3 px-3 pb-6">
                <Link
                  href={menu.perfil}
                  onClick={() => setAberto(false)}
                  className="flex min-h-11 w-full items-center gap-3 rounded-xl border border-line bg-white p-3"
                  data-testid="menu-unico-cartao-perfil"
                >
                  <Avatar
                    name={pessoa.nome}
                    size={48}
                    photoUrl={pessoa.foto ?? undefined}
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold text-ink">
                      {pessoa.nome || "Seu perfil"}
                    </span>
                    <span className="block text-sm text-muted">
                      Ver perfil{pessoa.papeis ? ` · ${pessoa.papeis}` : ""}
                    </span>
                  </span>
                  <ChevronRight
                    className="h-4 w-4 shrink-0 text-muted"
                    aria-hidden
                  />
                </Link>
                <Lista
                  itens={menu.trabalho}
                  aberto={grupo}
                  alternar={setGrupo}
                  fechar={() => setAberto(false)}
                  sair={sair}
                  idPainel={idPainel}
                  numero={numero}
                  testId="menu-unico-trabalho"
                />
                <Lista
                  itens={menu.pessoal}
                  aberto={grupo}
                  alternar={setGrupo}
                  fechar={() => setAberto(false)}
                  sair={sair}
                  idPainel={idPainel}
                  numero={numero}
                  testId="menu-unico-pessoal"
                />
                <Lista
                  itens={[menu.sair]}
                  aberto={null}
                  alternar={setGrupo}
                  fechar={() => setAberto(false)}
                  sair={sair}
                  idPainel={idPainel}
                  numero={numero}
                  testId="menu-unico-sair"
                />
              </div>
            </div>
          </>,
          document.body,
        )}
    </>
  );
}

function Contagem({ n }: { n: number }) {
  if (n <= 0) return null;
  return (
    <span className="rounded-full bg-sage-100 px-2 text-xs font-semibold tabular-nums text-forest">
      {n > 9 ? "9+" : n}
    </span>
  );
}

function Lista({
  itens,
  aberto,
  alternar,
  fechar,
  sair,
  numero,
  testId,
  idPainel,
}: {
  idPainel: string;
  itens: readonly ItemMenuUnico[];
  aberto: string | null;
  alternar: (id: string | null) => void;
  fechar: () => void;
  sair: () => void;
  numero: (k?: ContadorMenu) => number;
  testId: string;
}) {
  const linha =
    "flex min-h-12 w-full items-center gap-3 px-3 py-2 text-left hover:bg-surface-2 focus-visible:bg-surface-2 focus-visible:outline-none";
  return (
    <ul
      className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-white"
      data-testid={testId}
    >
      {itens.map((i) => {
        const Icone = ICONES[i.icone];
        const temFilhos = !!i.filhos?.length;
        const estaAberto = temFilhos && aberto === i.id;
        const vermelho = i.acao === "sair";
        const conteudo = (
          <>
            <Icone
              className={cn(
                "h-5 w-5 shrink-0",
                vermelho ? "text-red-700" : "text-forest",
              )}
              aria-hidden
            />
            <span className="min-w-0 flex-1">
              <span
                className={cn(
                  "block font-semibold",
                  vermelho ? "text-red-700" : "text-ink",
                )}
              >
                {i.rotulo}
              </span>
              {i.descricao && (
                <span className="block text-sm text-muted">{i.descricao}</span>
              )}
            </span>
            <Contagem n={numero(i.contador)} />
            {!vermelho && (
              <ChevronRight
                className={cn(
                  "h-4 w-4 shrink-0 text-muted motion-safe:transition-transform motion-reduce:transition-none",
                  estaAberto && "rotate-90",
                )}
                aria-hidden
              />
            )}
          </>
        );
        return (
          <li key={i.id}>
            {temFilhos ? (
              <button
                type="button"
                onClick={() => alternar(estaAberto ? null : i.id)}
                aria-expanded={temFilhos ? estaAberto : undefined}
                aria-controls={`${idPainel}-${i.id}`}
                className={linha}
                data-testid={`menu-unico-grupo-${i.id}`}
              >
                {conteudo}
              </button>
            ) : i.href ? (
              <Link
                href={i.href}
                onClick={fechar}
                className={linha}
                data-testid="menu-unico-item"
                data-href={i.href}
              >
                {conteudo}
              </Link>
            ) : (
              <button
                type="button"
                onClick={sair}
                className={linha}
                data-testid="menu-unico-sair-botao"
              >
                {conteudo}
              </button>
            )}
            {estaAberto && (
              <ul
                id={`${idPainel}-${i.id}`}
                className="divide-y divide-line border-t border-line bg-surface"
                data-testid={`menu-unico-filhos-${i.id}`}
              >
                {i.filhos!.map((f) => (
                  <li key={f.id}>
                    <Link
                      href={f.href}
                      onClick={fechar}
                      className="flex min-h-11 w-full items-center gap-3 py-2 pl-12 pr-3 text-ink hover:bg-surface-2 focus-visible:bg-surface-2 focus-visible:outline-none"
                      data-testid="menu-unico-folha"
                      data-href={f.href}
                    >
                      <span className="min-w-0 flex-1">{f.rotulo}</span>
                      <Contagem n={numero(f.contador)} />
                    </Link>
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
