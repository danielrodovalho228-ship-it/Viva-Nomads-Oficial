"use client";

import { useIsNative } from "@/lib/use-native";
import { isFlowRoute, abasDaBarraWeb, type MobileTab, type PapelBarra } from "@/lib/nav-mobile";
import { BarraMenuUnico } from "@/components/menu-unico/pecas";
import { cn } from "@/lib/utils";
import { useBarraDoPapel } from "@/components/layout/use-barra-do-papel";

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
 * E1495: as abas são as da CONTA (abas-painel.ts, papelDasAbasDaConta) — não mudam com o modo nem com a página.
 */
export function MobileTabBar({
  proprietario,
  badges,
  comContrato,
}: {
  /** E1495: a conta é de proprietário (as abas são as da conta). A casca passa; nas páginas públicas a barra lê. */
  proprietario?: boolean;
  badges?: Partial<Record<NonNullable<MobileTab["badge"]>, number>>;
  /** MENUS-5: o morador tem contrato ("Minha estadia" aparece). A casca passa; nas páginas públicas a barra lê. */
  comContrato?: boolean;
}) {
  const native = useIsNative();
  // E1488: a lista (papel ativo, abas de abas-painel.ts, aba acesa) é a mesma da faixa do computador — um hook só.
  const { pathname, user, papel, tabs, contrato, paraAsPecas } = useBarraDoPapel(proprietario, comContrato);

  // Telas de fluxo não mostram a barra (mostram o MobileHeader).
  if (isFlowRoute(pathname)) return null;
  if (!papel || tabs.length === 0) return null;
  // E1461 (Daniel, 12/12 — mais recente que o E1427): SEM sessão, a barra do site no celular "fica como está hoje, com
  // Chat e Entrar" — as abas do papel + "Entrar" (6, com os nomes curtos). COM sessão, o E1427: só os 5 botões de
  // trabalho, com os nomes inteiros, sem aba Conta (a Conta mora no ≡ da faixa).
  const tabsWeb = user ? tabs : abasDaBarraWeb(papel, { comContrato: contrato }, false);

  function barra(papelAtivo: PapelBarra, lista: MobileTab[], className: string, label: string) {
    return <BarraMenuUnico papel={papelAtivo} rotulo={label} areaDoAparelho className={cn("fixed inset-x-0 bottom-0 z-40", className)} abas={paraAsPecas(lista, badges)} />;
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
