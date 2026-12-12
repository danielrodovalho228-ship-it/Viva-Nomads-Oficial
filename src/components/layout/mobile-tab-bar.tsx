"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuthStore } from "@/lib/store";
import { useModoAtual, useSessaoServidor, useUsuarioAtual } from "@/components/auth/sessao-servidor-contexto";
import { useIsNative } from "@/lib/use-native";
import { isFlowRoute, abasDoPapel, abasDaBarraWeb, papelDaBarra, rotuloDaAba, type MobileTab, type PapelBarra } from "@/lib/nav-mobile";
import { BarraMenuUnico } from "@/components/menu-unico/pecas";
import { useParceiroAprovado, usePreferenciaParceiro } from "@/lib/use-papel-barra";
import { ROTA_CONTADORES, normalizarContadores } from "@/lib/painel/contadores";
import { cn } from "@/lib/utils";
import { ancoraAtiva, ancorasDasAbas } from "@/config/abas-painel";
import { useSecaoAncora } from "@/components/layout/use-secao-ancora";

const ANCORAS_PARCEIRO = ancorasDasAbas(abasDoPapel("parceiro", { comContrato: false }));

/**
 * E1427 (menu único, Daniel 11/12): a barra fica SÓ com os botões de trabalho do papel (morador: Início, Buscar, Pedidos,
 * Mensagens, Estadia) — sem aba Conta nem aba Menu (a Conta mora no ≡ da faixa) — e com o desenho das capturas aprovadas
 * (components/menu-unico/pecas.tsx, BarraMenuUnico). A mesma barra no site e no app.
 *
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
  // E1461 (Daniel, 12/12 — mais recente que o E1427): SEM sessão, a barra do site no celular "fica como está hoje, com
  // Chat e Entrar" — as abas do papel + "Entrar" (6, com os nomes curtos). COM sessão, o E1427: só os 5 botões de
  // trabalho, com os nomes inteiros, sem aba Conta (a Conta mora no ≡ da faixa).
  const tabsWeb = user ? tabs : abasDaBarraWeb(papel, { comContrato: contrato }, false);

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
    return (
      <BarraMenuUnico
        papel={papelAtivo}
        rotulo={label}
        areaDoAparelho
        className={cn("fixed inset-x-0 bottom-0 z-40", className)}
        abas={lista.map((tab) => ({
          href: tab.authRequired && !user ? (tab.hrefSemLogin ?? `/auth?redirect=${encodeURIComponent(tab.href)}`) : tab.href,
          rotulo: rotuloDaAba(tab, lista.length),
          icone: tab.icon,
          atual: isActive(tab),
          contagem: tab.badge ? (badges?.[tab.badge] ?? 0) : 0,
          descricao: tab.descricao,
        }))}
      />
    );
  }

  return (
    <>
      {/* Site no celular (navegador): some no desktop. */}
      {barra(papel, tabsWeb, cn("web-only", native ? "" : "md:hidden"), "Navegação principal")}
      {/* Dentro do app: as mesmas abas, em qualquer largura (CSS .vn-tabbar). */}
      {barra(papel, tabs, "vn-tabbar hidden", "Abas do app")}
    </>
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
