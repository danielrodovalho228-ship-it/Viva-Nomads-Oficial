"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { useAuthStore } from "@/lib/store";
import { useSessaoServidor, useUsuarioAtual } from "@/components/auth/sessao-servidor-contexto";
import { abasDoPapel, rotuloDaAba, type MobileTab, type PapelBarra } from "@/lib/nav-mobile";
import { useParceiroAprovado, usePreferenciaParceiro } from "@/lib/use-papel-barra";
import { CONTADORES_VAZIOS, ROTA_CONTADORES, camposNaoLidos, normalizarContadores } from "@/lib/painel/contadores";
import { ancoraAtiva, ancorasDasAbas, papelDasAbasDaConta } from "@/config/abas-painel";
import { useSecaoAncora } from "@/components/layout/use-secao-ancora";
import type { AbaDaBarra } from "@/components/menu-unico/pecas";

const ANCORAS_PARCEIRO = ancorasDasAbas(abasDoPapel("parceiro", { comContrato: false }));

type Contagens = Partial<Record<NonNullable<MobileTab["badge"]>, number>>;

/**
 * E1488 (coordenador, 14/12) — a lista das abas de trabalho do papel ativo, UMA fonte para os dois lugares que a mostram:
 * a barra de baixo do celular (MobileTabBar) e a faixa do topo no computador (MenuUnicoDaCasca). As abas saem de
 * abas-painel.ts (abasDoPapel), na mesma ordem; nenhum nome é escrito por quem as desenha. Antes (E1427), só a barra fazia
 * esta conta; ela mudou para aqui tal e qual (sessão do quadro, modo ativo, parceiro, contrato, aba acesa).
 *
 * E1495 (Gerente, 14/12): o conjunto é o da CONTA (papelDasAbasDaConta, em abas-painel.ts) — sem modo e sem a área da
 * página. `proprietarioDoPai`: a casca do painel dá o que já leu; nas páginas públicas a lista lê o mesmo GET dos
 * contadores. Até lá, vale o papel de cadastro da conta.
 */
export function useBarraDoPapel(proprietarioDoPai?: boolean, comContratoDoPai?: boolean) {
  const pathname = usePathname();
  // E793 (A4): no painel com a sessão do servidor, usuário e modo do quadro (1º quadro = servidor); sem ela, o store.
  const sessao = useSessaoServidor();
  const usuarioDoQuadro = useUsuarioAtual();
  const storeUser = useAuthStore((s) => s.user);
  const user = sessao ? usuarioDoQuadro : storeUser;
  const parceiroAprovado = useParceiroAprovado();
  const preferenciaParceiro = usePreferenciaParceiro();
  const fatos = useFatosDaConta(comContratoDoPai, proprietarioDoPai, !!user);
  const contrato = fatos.contrato;
  // E340: a aba-âncora acesa (parceiro) acompanha a seção visível do painel.
  const secao = useSecaoAncora(ANCORAS_PARCEIRO?.rota ?? "", ANCORAS_PARCEIRO?.ids ?? [], pathname);

  const proprietario = user ? (fatos.proprietario ?? user.role === "owner") : false;
  const papel: PapelBarra | null = papelDasAbasDaConta({ admin: user?.role === "admin", pathname, proprietario, parceiroAprovado, preferenciaParceiro });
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

/**
 * Fora da casca (páginas públicas), a lista lê o mesmo GET dos contadores para saber se há contrato e se a conta tem
 * imóvel (E1495: o conjunto das abas). O que a casca já deu não é lido de novo.
 */
function useFatosDaConta(contratoDoPai: boolean | undefined, proprietarioDoPai: boolean | undefined, logado: boolean): { contrato: boolean; proprietario: boolean | undefined } {
  const [lido, setLido] = useState<{ contrato: boolean; proprietario: boolean | undefined } | null>(null);
  const precisa = contratoDoPai === undefined || proprietarioDoPai === undefined;
  useEffect(() => {
    if (!precisa || !logado) return;
    const controle = new AbortController();
    fetch(ROTA_CONTADORES, { cache: "no-store", credentials: "same-origin", signal: controle.signal })
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (json) {
          // "Não li" não é "não tem" (E1093): sem o campo lido, fica o papel de cadastro.
          const c = normalizarContadores(json, CONTADORES_VAZIOS);
          const naoLido = camposNaoLidos(json).includes("temImovel");
          setLido({ contrato: c.estadiaAtiva || c.contratosParaAssinar > 0, proprietario: naoLido ? undefined : c.temImovel });
        }
      })
      .catch(() => {});
    return () => controle.abort();
  }, [precisa, logado]);
  return { contrato: contratoDoPai ?? lido?.contrato ?? false, proprietario: proprietarioDoPai ?? lido?.proprietario };
}
