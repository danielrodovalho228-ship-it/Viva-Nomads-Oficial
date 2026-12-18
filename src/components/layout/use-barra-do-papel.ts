"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { useAuthStore } from "@/lib/store";
import { useViewMode } from "@/lib/roles";
import { useModoAtual, useSessaoServidor, useUsuarioAtual } from "@/components/auth/sessao-servidor-contexto";
import { abasDoPapel, papelDaBarra, rotuloDaAba, type MobileTab, type PapelBarra } from "@/lib/nav-mobile";
import { useParceiroAprovado, usePreferenciaParceiro } from "@/lib/use-papel-barra";
import { ROTA_CONTADORES, normalizarContadores } from "@/lib/painel/contadores";
import { ancoraAtiva, ancorasDasAbas } from "@/config/abas-painel";
import { useSecaoAncora } from "@/components/layout/use-secao-ancora";
import type { AbaDaBarra } from "@/components/menu-unico/pecas";

const ANCORAS_PARCEIRO = ancorasDasAbas(abasDoPapel("parceiro", { comContrato: false }));

type Contagens = Partial<Record<NonNullable<MobileTab["badge"]>, number>>;

/**
 * O `world` da casca: o modo efetivo da conta (useViewMode), UMA conta só para a casca (a barra de baixo e o menu único
 * com o seletor) e para o Perfil (a etiqueta "Perfil · X" e os números do cartão). Decisão do coordenador (16/12): a
 * etiqueta e os números leem o MESMO valor do modo ativo que o seletor; nenhuma outra leitura do papel.
 */
export function useMundoDaCasca(): "tenant" | "owner" {
  return useViewMode().mode === "owner" ? "owner" : "tenant";
}

/**
 * E1488 (coordenador, 14/12) — a lista das abas de trabalho do papel ativo, UMA fonte para os dois lugares que a mostram:
 * a barra de baixo do celular (MobileTabBar) e a faixa do topo no computador (MenuUnicoDaCasca). As abas saem de
 * abas-painel.ts (abasDoPapel), na mesma ordem; nenhum nome é escrito por quem as desenha. Antes (E1427), só a barra fazia
 * esta conta; ela mudou para aqui tal e qual (sessão do quadro, modo ativo, parceiro, contrato, aba acesa).
 *
 * `world` vem da casca (modo do painel) ou da página pública ("tenant"); com sessão vale o modo ATIVO da conta.
 */
export function useBarraDoPapel(world: "tenant" | "owner", comContratoDoPai?: boolean) {
  const pathname = usePathname();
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
  const contrato = useComContrato(comContratoDoPai, !!user);
  // E340: a aba-âncora acesa (parceiro) acompanha a seção visível do painel.
  const secao = useSecaoAncora(ANCORAS_PARCEIRO?.rota ?? "", ANCORAS_PARCEIRO?.ids ?? [], pathname);

  const modo: "tenant" | "owner" = user ? (activeMode ?? world) : "tenant";
  const papel: PapelBarra | null = papelDaBarra({ admin: user?.role === "admin", modo, parceiroAprovado, preferenciaParceiro, pathname });
  const tabs = abasDoPapel(papel, { comContrato: contrato });

  function atual(tab: MobileTab): boolean {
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

  /** A lista no formato das peças do menu único (barra de baixo e faixa): endereço, nome, ícone, acesa e contagem. */
  function paraAsPecas(lista: MobileTab[], contagens?: Contagens): AbaDaBarra[] {
    return lista.map((tab) => ({
      href: tab.authRequired && !user ? (tab.hrefSemLogin ?? `/auth?redirect=${encodeURIComponent(tab.href)}`) : tab.href,
      rotulo: rotuloDaAba(tab, lista.length),
      icone: tab.icon,
      atual: atual(tab),
      contagem: tab.badge ? (contagens?.[tab.badge] ?? 0) : 0,
      descricao: tab.descricao,
    }));
  }

  return { pathname, user, papel, tabs, contrato, paraAsPecas };
}

/** Fora da casca (páginas públicas), a lista lê o mesmo GET dos contadores para saber se há contrato. */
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
