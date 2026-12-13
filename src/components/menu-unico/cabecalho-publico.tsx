"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useAuthStore } from "@/lib/store";
import { useMontado } from "@/lib/use-client-state";
import { lerMeuAvatar } from "@/lib/sessao/leituras-da-casca";
import { nomeAvatarExibicao } from "@/lib/roles";
import { useParceiroAprovado } from "@/lib/use-papel-barra";
import { CONTADORES_VAZIOS, ROTA_CONTADORES, normalizarContadores, type ContadoresPainel } from "@/lib/painel/contadores";
import { PROGRAMA_INDICACAO } from "@/lib/flags";
import { tituloDaTelaApp } from "@/lib/nav-mobile";
import { sairDaCasca } from "@/lib/sessao/sair-da-casca";
import { Navbar } from "@/components/layout/navbar";
import { AppHeader } from "@/components/app/app-header";
import { MenuUnicoDaCasca } from "@/components/menu-unico/menu-unico-da-casca";

/**
 * E1427 — o cabeçalho das páginas públicas. COM SESSÃO (a busca incluída): a faixa do menu único, a mesma do painel, no
 * site e no app, em todas as larguras. SEM SESSÃO: o cabeçalho público de sempre (Navbar no site; o cabeçalho curto no
 * app). O servidor pinta sempre o estado sem sessão; o cliente troca depois de ler a sessão do aparelho (como a Navbar já
 * fazia com o "Meu painel").
 */
export function CabecalhoPublico({ antesDoSite }: { antesDoSite?: React.ReactNode }) {
  const montado = useMontado();
  const user = useAuthStore((s) => s.user);
  const logado = montado && !!user;
  if (!logado) {
    return (
      <>
        <div className="web-only contents">
          {antesDoSite}
          <Navbar />
        </div>
        <AppHeader />
      </>
    );
  }
  return (
    <>
      {/* O aviso de pré-lançamento vale com e sem sessão (como antes). */}
      {antesDoSite && <div className="web-only contents">{antesDoSite}</div>}
      <FaixaComSessao />
    </>
  );
}

function FaixaComSessao() {
  const router = useRouter();
  const pathname = usePathname();
  const user = useAuthStore((s) => s.user);
  const signOut = useAuthStore((s) => s.signOut);
  const parceiroAprovado = useParceiroAprovado();
  const [foto, setFoto] = useState<string | null>(null);
  const [c, setC] = useState<ContadoresPainel>(CONTADORES_VAZIOS);
  const userId = user?.id;

  useEffect(() => {
    if (!userId) return;
    let vivo = true;
    lerMeuAvatar(userId)
      .then((r) => vivo && setFoto(r.url))
      .catch(() => {});
    // O mesmo GET dos contadores da casca do painel: quem a conta é (dono, estadia) e os números do menu.
    const controle = new AbortController();
    fetch(ROTA_CONTADORES, { cache: "no-store", credentials: "same-origin", signal: controle.signal })
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (vivo && json) setC((antes) => normalizarContadores(json, antes));
      })
      .catch(() => {});
    return () => {
      vivo = false;
      controle.abort();
    };
  }, [userId]);

  return (
    <MenuUnicoDaCasca
      nome={nomeAvatarExibicao(user)}
      foto={foto}
      conta={{ morador: true, proprietario: c.temImovel, avaliador: parceiroAprovado, equipe: user?.role === "admin", estadiaAtiva: c.estadiaAtiva, imoveisAtivos: c.imoveisAtivos, indicacoes: PROGRAMA_INDICACAO, anuncioUnico: c.anuncioUnico }}
      titulo={tituloDaTelaApp(pathname)}
      contagens={{ propostas: c.propostasAguardando, contratos: c.contratosParaAssinar }}
      onSair={() => void sairDaCasca(signOut, (href) => router.push(href))}
    />
  );
}
