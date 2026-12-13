"use client";

import { useEffect, useState } from "react";
import { useMontado } from "@/lib/use-client-state";
import Link from "next/link";
import { Menu, X } from "lucide-react";
import { FALE_COM_A_VIVA, PUBLIC_NAV } from "@/lib/constants";
import { Logo } from "@/components/ui/logo";
import { ButtonLink } from "@/components/ui/button";
import { useAuthStore } from "@/lib/store";
import { lerMeuAvatar } from "@/lib/sessao/leituras-da-casca";
import { nomeAvatarExibicao } from "@/lib/roles";
import { cn } from "@/lib/utils";
import { SELETOR_IDIOMA } from "@/lib/flags";
import { SeletorIdioma } from "@/components/layout/seletor-idioma";
import { FaixaDaSessao } from "@/components/menu-unico/faixa-sessao";
import { contaDoMenu } from "@/lib/menu-unico/conta-do-menu";
import { useParceiroAprovado } from "@/lib/use-papel-barra";
import { CONTADORES_VAZIOS, ROTA_CONTADORES, normalizarContadores, type ContadoresPainel } from "@/lib/painel/contadores";
import { useSairDoSite } from "@/components/account/use-sair";
import { PROGRAMA_INDICACAO } from "@/lib/flags";

const LINK = "whitespace-nowrap text-sm font-medium text-ink/75 transition-colors hover:text-forest";

/**
 * Cabeçalho público — E176 (PUBLICO-A, mockups aprovados): Imóveis · Para proprietários (L-072) · Empresas + "Fale com a Viva" em texto
 * + Entrar (logado: "Meu painel"). Fundo clean, verde da marca. O cabeçalho NÃO some na /buscar: logo, links e conta
 * ficam (como no Furnished Finder). Abaixo de 1024 px, o mesmo conteúdo no menu hambúrguer.
 * E1404 (Daniel, 11/12): no CELULAR (< 768 px), SEM sessão, o cabeçalho sai — a página abre direto no conteúdo. Entrar é a
 * 6.ª aba da barra de baixo; os links moram no rodapé; a marca, no rodapé e nos ecrãs de entrada. No tablet e no computador, fica.
 * E1427 + E1423 (menu único): COM sessão o cabeçalho fica em todas as larguras (a busca incluída), com a mesma faixa do
 * painel — sino com o contador, a foto (leva ao Perfil) e o ≡ do menu único. O "Meu painel" saiu (o Início está no ≡).
 */
export function Navbar() {
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  // Reconhece a sessão: sem isto o cabeçalho mostrava "Entrar" mesmo logado.
  // `mounted` evita mismatch de hidratação (o servidor sempre renderiza o estado
  // deslogado; o cliente corrige após reidratar o store).
  const user = useAuthStore((s) => s.user);
  const mounted = useMontado();
  const loggedIn = mounted && !!user;

  // Foto do próprio usuário (opcional) para a faixa da sessão.
  const [foto, setFoto] = useState<string | null>(null);
  const userId = user?.id;
  useEffect(() => {
    if (!mounted || !userId) return;
    let vivo = true;
    lerMeuAvatar(userId)
      .then((r) => {
        if (vivo) setFoto(r.url);
      })
      .catch(() => {});
    return () => {
      vivo = false;
    };
  }, [mounted, userId]);
  // CONTA-A: só o nome do perfil vira rosto; sem nome, a silhueta.
  // E788: o avatar usa o nome completo (as mesmas iniciais do Perfil e do painel).
  const nomeAvatar = nomeAvatarExibicao(user);

  // E1427: o menu único precisa de saber o que a conta tem (o mesmo GET da casca do painel).
  const [contadores, setContadores] = useState<ContadoresPainel>(CONTADORES_VAZIOS);
  useEffect(() => {
    if (!mounted || !userId) return;
    const controle = new AbortController();
    fetch(ROTA_CONTADORES, { cache: "no-store", credentials: "same-origin", signal: controle.signal })
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (json) setContadores((antes) => normalizarContadores(json, antes));
      })
      .catch(() => {});
    return () => controle.abort();
  }, [mounted, userId]);
  const parceiroAprovado = useParceiroAprovado();
  const sair = useSairDoSite();
  const contaMenu = contaDoMenu({
    temImovel: contadores.temImovel,
    parceiroAprovado,
    admin: user?.role === "admin",
    estadiaAtiva: contadores.estadiaAtiva,
    imoveisAtivos: contadores.imoveisAtivos,
    indicacoes: PROGRAMA_INDICACAO,
  });

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header className={cn("sticky top-0 z-40 border-b bg-white transition-shadow", !loggedIn && "max-md:hidden", scrolled ? "border-line shadow-flutuante" : "border-transparent")} data-testid="topo-publico">
      <nav className="flex h-18 w-full items-center gap-8 px-4 py-3 sm:px-8 2xl:gap-12 2xl:px-12">
        {/* E960: alvo de 44 px no toque (o logo mede 32 px); o cabeçalho próprio da 404 tinha, e o E916 trouxe a 404 para cá.
            Devolução de 19/11: o `alvo-toque` só estende a área em tela de toque (um ::after) e o retângulo da âncora
            seguia com 32 px. `min-h-11` dá os 44 px à própria âncora, em qualquer tela; o símbolo e o nome ficam
            centrados nela (a raiz do Logo é inline-flex items-center), por isso o desenho não muda. */}
        <Logo className="alvo-toque min-h-11 shrink-0" />

        <div data-testid="nav-links" className="hidden min-w-0 flex-1 items-center gap-6 lg:flex 2xl:gap-8">
          {PUBLIC_NAV.map((item) => (
            <Link key={item.href} href={item.href} className={LINK}>
              {item.label}
            </Link>
          ))}
        </div>

        <div data-testid="nav-acoes" className="hidden shrink-0 items-center gap-4 lg:flex">
          <Link href={FALE_COM_A_VIVA.href} className={LINK} data-testid="nav-fale-com-a-viva">
            {FALE_COM_A_VIVA.label}
          </Link>
          {/* PUBLICO-A: globo PT/EN ao lado do Entrar, atrás da chave SELETOR_IDIOMA (desligada). */}
          {SELETOR_IDIOMA && <SeletorIdioma />}
          {!loggedIn && (
            <ButtonLink href="/auth" variant="primary" size="sm" data-testid="nav-entrar">
              Entrar
            </ButtonLink>
          )}
        </div>

        {loggedIn ? (
          <div className="ml-auto lg:ml-0">
            <FaixaDaSessao px="publico" nome={nomeAvatar} foto={foto} conta={contaMenu} contadores={contadores} onSair={() => void sair()} />
          </div>
        ) : (
          <button
            className="ml-auto grid h-11 w-11 shrink-0 place-items-center rounded-lg text-ink lg:hidden"
            onClick={() => setOpen((v) => !v)}
            aria-label={open ? "Fechar menu" : "Abrir menu"}
            aria-expanded={open}
            data-testid="nav-menu"
          >
            {open ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
          </button>
        )}
      </nav>

      {open && !loggedIn && (
        <div className="border-t border-line bg-white lg:hidden" data-testid="nav-menu-lista">
          <div className="flex flex-col gap-1 px-4 py-4 sm:px-8">
            {PUBLIC_NAV.map((item) => (
              <Link key={item.href} href={item.href} className="rounded-lg px-3 py-3 text-base font-medium text-ink hover:bg-sage-100" onClick={() => setOpen(false)}>
                {item.label}
              </Link>
            ))}
            <Link href={FALE_COM_A_VIVA.href} className="rounded-lg px-3 py-3 text-base font-medium text-ink hover:bg-sage-100" onClick={() => setOpen(false)}>
              {FALE_COM_A_VIVA.label}
            </Link>
            {SELETOR_IDIOMA && <SeletorIdioma celular className="px-3" />}
            <div className="mt-2 flex flex-col gap-2">
              <ButtonLink href="/auth" variant="primary" onClick={() => setOpen(false)}>
                Entrar
              </ButtonLink>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
