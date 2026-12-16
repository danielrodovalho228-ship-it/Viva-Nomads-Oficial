"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";
import { SinoAvisos, useAvisos } from "@/components/painel/sino-avisos";
import { FaixaMenuUnico, PainelMenuUnico, type PessoaDoMenu } from "@/components/menu-unico/pecas";
import { faixaComLogo } from "@/lib/menu-unico/faixa-com-logo";
import { VERSAO_DA_VIVA, FAIXA, menuUnico, linhaDosPapeis, itemAtualDoMenu, modoDaVisaoGeral, tituloDaFaixa, type ContaDoMenu, type ContadorMenu } from "@/lib/menu-unico/menu-unico";
import { salvarModo } from "@/lib/salvar-modo";
import { versaoMostrada } from "@/lib/menu-unico/versao";
import { ABAS_PARCEIRO, ancoraAtiva, ancorasDasAbas } from "@/config/abas-painel";
import { useSecaoAncora } from "@/components/layout/use-secao-ancora";
import { useBarraDoPapel } from "@/components/layout/use-barra-do-papel";
import { useHaBuscaPropria } from "@/lib/busca-propria";
import type { MobileTab } from "@/lib/nav-mobile";

const ANCORAS_PARCEIRO = ancorasDasAbas(ABAS_PARCEIRO);
/** O User-Agent não muda durante a visita: nada a assinar. */
const semAssinatura = () => () => {};

/**
 * E1427 — o menu único na casca REAL (painel e páginas públicas com sessão): a faixa curta em cima (sino com o contador ·
 * nome da tela · foto · ≡) e o painel lateral pela direita, com a foto e o nome no topo e os grupos que abrem no sítio.
 * Um menu só, o mesmo no celular e no computador. A foto leva ao Perfil e NÃO abre o menu; só o ≡ abre. Toda a Conta
 * (Perfil, Dados, Privacidade, Segurança, Notificações, Pagamentos, Avaliações) mora aqui dentro.
 *
 * As peças (faixa e painel) são as do protótipo aprovado (components/menu-unico/pecas.tsx).
 */
export function MenuUnicoDaCasca({
  nome,
  foto,
  conta,
  titulo,
  contagens,
  proprietario,
  comContrato,
  badges,
  className,
}: {
  nome: string;
  foto: string | null;
  conta: ContaDoMenu;
  /** O nome da tela aberta (o mesmo título do cabeçalho do app). */
  titulo: string;
  /** Os números que a casca já lê (mensagens, propostas, contratos…). Os avisos vêm do sino. */
  contagens: Partial<Record<ContadorMenu, number>>;
  /**
   * E1495: a conta é de proprietário para as abas de trabalho (a casca dá o que já leu; sem ele, a faixa lê sozinha). As
   * abas são as da conta, nunca as do modo nem as da página.
   */
  proprietario?: boolean;
  /** E1488: o mesmo `comContrato` e os mesmos números que a casca dá à barra de baixo (as abas são as mesmas). */
  comContrato?: boolean;
  badges?: Partial<Record<NonNullable<MobileTab["badge"]>, number>>;
  className?: string;
}) {
  const pathname = usePathname();
  // E1488 (coordenador, 14/12): as 5 abas de trabalho do papel ativo na faixa do computador — a MESMA lista da barra de
  // baixo do celular (um hook só, que lê abas-painel.ts). Nenhum nome é escrito aqui.
  // E1495: o conjunto é o da conta (tem imóvel → proprietário), o mesmo dado do grupo «Meus imóveis» deste menu.
  const barra = useBarraDoPapel(proprietario, comContrato);
  const abas = barra.user && barra.papel ? barra.paraAsPecas(barra.tabs, badges) : undefined;
  // A seção visível do painel do parceiro (a mesma régua da barra de baixo): dá o nome da tela à faixa.
  const secao = useSecaoAncora(ANCORAS_PARCEIRO?.rota ?? "", ANCORAS_PARCEIRO?.ids ?? [], pathname);
  const [aberto, setAberto] = useState(false);
  const [grupo, setGrupo] = useState<string | null>(null);
  const abrir = useRef<HTMLButtonElement>(null);
  const fechar = useRef<HTMLButtonElement>(null);
  const avisos = useAvisos().naoLidas;
  // E1489: a página declarou a sua busca (src/lib/busca-propria.ts) — a faixa fica sem a dela. Nada de endereços aqui.
  const semBusca = useHaBuscaPropria();

  // Trocou de tela (folha tocada, voltar do aparelho): o menu fecha.
  const [rota, setRota] = useState(pathname);
  if (rota !== pathname) {
    setRota(pathname);
    setAberto(false);
  }

  // A faixa está na tela: as barras fixas das páginas (a da busca) prendem-se debaixo dela, não no topo.
  useEffect(() => {
    document.documentElement.dataset.faixa = "";
    return () => {
      delete document.documentElement.dataset.faixa;
    };
  }, []);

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
    // Com o painel aberto a página de trás não rola (o painel tem a sua rolagem).
    const antes = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", tecla);
      document.body.style.overflow = antes;
    };
  }, [aberto]);

  const menu = menuUnico(conta);
  // MU-3 (decisão do Gerente, fatia B): dentro do app, a versão dele (o User-Agent); no servidor e na hidratação, a do site.
  const versao = useSyncExternalStore(
    semAssinatura,
    () => versaoMostrada(navigator.userAgent),
    () => VERSAO_DA_VIVA,
  );
  const pessoa: PessoaDoMenu = { nome, papeis: linhaDosPapeis(conta), foto };
  const numeros: Partial<Record<ContadorMenu, number>> = { ...contagens, avisos };
  const numero = (k?: string) => (k ? (numeros[k as ContadorMenu] ?? 0) : 0);
  // E1427 produção (mapa do menu): cada "Visão geral" abre o Início do SEU papel — grava o modo (a troca do interruptor
  // do Início, E1467) e abre o Início. O resto dos destinos navega como link.
  const aoTocar = (href: string, e: React.MouseEvent) => {
    const modo = modoDaVisaoGeral(href);
    if (!modo) return;
    e.preventDefault();
    setAberto(false);
    void salvarModo(modo)
      .catch(() => false)
      .then(() => window.location.assign("/dashboard"));
  };

  return (
    <>
      <FaixaMenuUnico
        pessoa={pessoa}
        titulo={tituloDaFaixa(pathname, titulo, ancoraAtiva(ABAS_PARCEIRO, pathname, secao))}
        avisos={avisos}
        sino={<SinoAvisos px="faixa" naFaixa />}
        perfil={FAIXA.foto}
        aberto={aberto}
        onAbrir={() => {
          setGrupo(itemAtualDoMenu(menu, pathname)?.grupo ?? grupo);
          setAberto(true);
        }}
        abrirRef={abrir}
        abas={abas}
        semBusca={semBusca}
        comLogo={faixaComLogo(pathname)}
        className={className}
      />
      <PainelMenuUnico pessoa={pessoa} menu={{ ...menu, versao }} aberto={aberto} grupo={grupo} alternarGrupo={setGrupo} fechar={() => setAberto(false)} fecharRef={fechar} numero={numero} aoTocar={aoTocar} atual={pathname} />
    </>
  );
}
