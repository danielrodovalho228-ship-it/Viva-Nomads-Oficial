"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuthStore } from "@/lib/store";
import { useModoAtual, useSessaoServidor, useUsuarioAtual } from "@/components/auth/sessao-servidor-contexto";
import { useIsNative } from "@/lib/use-native";
import { isFlowRoute, abasDoPapel, abasDaBarraWeb, papelDaBarra, rotuloDaAba, type MobileTab, type PapelBarra } from "@/lib/nav-mobile";
import { useAvisos } from "@/components/painel/sino-avisos";
import { rotuloContagem } from "@/lib/notifications/sino";
import { useParceiroAprovado, usePreferenciaParceiro } from "@/lib/use-papel-barra";
import { ROTA_CONTADORES, normalizarContadores } from "@/lib/painel/contadores";
import { cn } from "@/lib/utils";
import { ancoraAtiva, ancorasDasAbas } from "@/config/abas-painel";
import { useSecaoAncora } from "@/components/layout/use-secao-ancora";

const ANCORAS_PARCEIRO = ancorasDasAbas(abasDoPapel("parceiro", { comContrato: false }));

/**
 * Barra inferior por PAPEL (Prompt 41, item 2): 5 itens para o morador, o proprietário e o parceiro aprovado; o
 * admin só não tem barra nas telas /admin (no painel, a do modo ativo — D-V). A mesma lista no site (celular, < md) e no app (qualquer largura, CSS .vn-tabbar). Esconde-se
 * nas telas de fluxo (isFlowRoute). Flutua sobre a página: sombra única --shadow-flutuante (adendo ao 40).
 * Abas que exigem login, sem sessão, levam a /auth?redirect= (o Início do visitante é a home).
 *
 * `world` vem da casca (modo do painel) ou da página pública ("tenant"); com sessão vale o modo ATIVO da conta.
 */
export function MobileTabBar({
  world,
  badges,
  comContrato,
}: {
  world: "tenant" | "owner";
  badges?: Partial<Record<NonNullable<MobileTab["badge"]>, number>>;
  /** MENUS-5: o morador tem contrato ("Minha estadia" aparece). A casca passa; nas páginas públicas a barra lê. */
  comContrato?: boolean;
}) {
  const pathname = usePathname();
  const native = useIsNative();
  // E793 (A4): no painel com a sessão do servidor, usuário e modo do quadro (1º quadro = servidor); sem ela, o store.
  const sessao = useSessaoServidor();
  const usuarioDoQuadro = useUsuarioAtual();
  const modoDoQuadro = useModoAtual();
  const storeUser = useAuthStore((s) => s.user);
  const storeMode = useAuthStore((s) => s.activeMode);
  const user = sessao ? usuarioDoQuadro : storeUser;
  const activeMode = sessao ? modoDoQuadro : storeMode;
  const parceiroAprovado = useParceiroAprovado();
  const preferenciaParceiro = usePreferenciaParceiro();

  const contrato = useComContrato(comContrato, !!user);
  // E340: a aba-âncora acesa (parceiro) acompanha a seção visível do painel.
  const secao = useSecaoAncora(ANCORAS_PARCEIRO?.rota ?? "", ANCORAS_PARCEIRO?.ids ?? [], pathname);

  // Telas de fluxo não mostram a barra (mostram o MobileHeader).
  if (isFlowRoute(pathname)) return null;

  const modo: "tenant" | "owner" = user ? (activeMode ?? world) : "tenant";
  const papel = papelDaBarra({ admin: user?.role === "admin", modo, parceiroAprovado, preferenciaParceiro, pathname });
  const tabs = abasDoPapel(papel, { comContrato: contrato });
  if (!papel || tabs.length === 0) return null;
  // E1404: no site, sem a barra do topo no celular, a 6.ª aba é a entrada da conta (Entrar / Conta com o selo dos avisos).
  const tabsWeb = abasDaBarraWeb(papel, { comContrato: contrato }, !!user);

  function isActive(tab: MobileTab): boolean {
    const [rota, ancora] = tab.href.split("#");
    // As subabas da aba (ex.: Candidaturas em Pedidos) também a acendem; "/dashboard" só exato.
    if ((tab.ativoEm ?? []).some((h) => (h === "/dashboard" ? pathname === h : pathname === h || pathname.startsWith(h + "/")))) return true;
    // Abas do parceiro são âncoras da mesma página. E340/E460: a da área atual — a seção visível na raiz do painel
    // (sem seção, Início), Início nas subpáginas do painel (avaliação); a mesma regra do topo do computador.
    if (ancora) return ancoraAtiva(tabs, pathname, secao) === ancora;
    if (pathname === rota) return true;
    // Abas "raiz" não acendem em sub-rotas (senão Início ficaria sempre ativo).
    if (rota === "/" || rota === "/dashboard") return false;
    return pathname.startsWith(rota + "/");
  }

  function barra(papelAtivo: PapelBarra, lista: MobileTab[], className: string, label: string) {
    const activeColor = papelAtivo === "proprietario" ? "#7a4a12" : "var(--color-forest)";
    return (
      <nav
        aria-label={label}
        data-papel={papelAtivo}
        className={cn("fixed inset-x-0 bottom-0 z-40 border-t border-line bg-surface shadow-flutuante print:hidden", className)}
        style={{ paddingBottom: "env(safe-area-inset-bottom, 0px)" }}
      >
        <ul className="grid" style={{ gridTemplateColumns: `repeat(${lista.length}, minmax(0, 1fr))` }}>
          {lista.map((tab) => {
            const Icon = tab.icon;
            const active = isActive(tab);
            const href = tab.authRequired && !user ? (tab.hrefSemLogin ?? `/auth?redirect=${encodeURIComponent(tab.href)}`) : tab.href;
            const count = tab.badge ? badges?.[tab.badge] ?? 0 : 0;
            return (
              <li key={tab.href}>
                <Link
                  href={href}
                  aria-current={active ? "page" : undefined}
                  aria-label={tab.descricao}
                  title={tab.descricao}
                  className="relative flex min-h-14 min-w-0 flex-col items-center justify-center gap-1 py-2 text-[11px] font-semibold text-muted"
                  style={active ? { color: activeColor } : undefined}
                >
                  <span className="relative">
                    <Icon className="h-5 w-5" />
                    {tab.badge === "avisos" && <SeloAvisos />}
                    {count > 0 && (
                      <span
                        className="absolute -right-2 -top-2 grid h-4 min-w-4 place-items-center rounded-full bg-champagne px-1 text-[11px] leading-none font-semibold tabular-nums text-forest"
                        aria-label={`${count} ${tab.badge === "mensagens" ? "não lidas" : tab.badge === "equipe" ? "pendentes" : "novos"}`}
                      >
                        {count > 9 ? "9+" : count}
                      </span>
                    )}
                  </span>
                  {/* H2 (auditoria Hallmark, 05/12; antes E229): o rótulo fica a 11 px em todas as larguras (regra 75).
                      "Interessados" mede 68,7 px: abaixo de 390 px sai a folga lateral (a 375 px, com a folga, sobravam só
                      67 px e o rótulo era cortado); só abaixo de 360 px, onde a coluna tem 64 px, o espaçamento fica mais
                      justo. O nome aprovado fica (E85). */}
                  <span className="block w-full truncate px-1 text-center max-[389px]:px-0 max-[359px]:tracking-tighter">{rotuloDaAba(tab, lista.length)}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    );
  }

  return (
    <>
      {/* Site no celular (navegador): some no desktop. */}
      {barra(papel, tabsWeb, cn("web-only", native ? "" : "md:hidden"), "Navegação principal")}
      {/* Dentro do app: as abas do papel, em qualquer largura (CSS .vn-tabbar); a Conta mora no cabeçalho do app. */}
      {barra(papel, tabs, "vn-tabbar hidden", "Abas do app")}
    </>
  );
}

/**
 * E1404: o selo da aba Conta — o número de avisos não lidos do antigo sino do topo (a mesma leitura e o mesmo "9+"). Só
 * existe com sessão (a aba Conta só aparece com sessão), por isso a leitura dos avisos não corre para o visitante.
 */
function SeloAvisos() {
  const rotulo = rotuloContagem(useAvisos().naoLidas);
  if (!rotulo) return null;
  return (
    <span
      className="absolute -right-2 -top-2 grid h-4 min-w-4 place-items-center rounded-full bg-champagne px-1 text-[11px] leading-none font-semibold tabular-nums text-forest"
      aria-label={`${rotulo} avisos não lidos`}
      data-testid="aba-conta-contagem"
    >
      {rotulo}
    </span>
  );
}

/** Fora da casca (páginas públicas), a barra lê o mesmo GET dos contadores para saber se há contrato. */
function useComContrato(doPai: boolean | undefined, logado: boolean): boolean {
  const [lido, setLido] = useState(false);
  useEffect(() => {
    if (doPai !== undefined || !logado) return;
    const controle = new AbortController();
    fetch(ROTA_CONTADORES, { cache: "no-store", credentials: "same-origin", signal: controle.signal })
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (json) {
          const c = normalizarContadores(json);
          setLido(c.estadiaAtiva || c.contratosParaAssinar > 0);
        }
      })
      .catch(() => {});
    return () => controle.abort();
  }, [doPai, logado]);
  return doPai ?? lido;
}
