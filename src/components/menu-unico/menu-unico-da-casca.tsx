"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";
import { SinoAvisos, useAvisos } from "@/components/painel/sino-avisos";
import { FaixaMenuUnico, PainelMenuUnico, type PessoaDoMenu } from "@/components/menu-unico/pecas";
import { faixaComLogo } from "@/lib/menu-unico/faixa-com-logo";
import { VERSAO_DA_VIVA, FAIXA, menuUnico, linhaDosPapeis, itemAtualDoMenu, modoDaVisaoGeral, tituloDaFaixa, type ContaDoMenu, type ContadorMenu } from "@/lib/menu-unico/menu-unico";
import { versaoMostrada } from "@/lib/menu-unico/versao";
import { ABAS_PARCEIRO, ancoraAtiva, ancorasDasAbas } from "@/config/abas-painel";
import { useSecaoAncora } from "@/components/layout/use-secao-ancora";
import { useBarraDoPapel } from "@/components/layout/use-barra-do-papel";
import { useHaBuscaPropria } from "@/lib/busca-propria";
import { useTrocaPapel } from "@/components/papel/use-troca-papel";
import { DURACAO_TROCA_DE_MODO_MS, SeletorDeModoDoMenu } from "@/components/menu-unico/seletor-de-modo";
import type { ModoDoMenu } from "@/config/menu-por-papel";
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
  world,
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
  /** E1488: o modo de onde a faixa tira as abas de trabalho (o mesmo `world` da barra de baixo). */
  world: "tenant" | "owner";
  /** E1488: o mesmo `comContrato` e os mesmos números que a casca dá à barra de baixo (as abas são as mesmas). */
  comContrato?: boolean;
  badges?: Partial<Record<NonNullable<MobileTab["badge"]>, number>>;
  className?: string;
}) {
  const pathname = usePathname();
  // E1488 (coordenador, 14/12): as 5 abas de trabalho do papel ativo na faixa do computador — a MESMA lista da barra de
  // baixo do celular (um hook só, que lê abas-painel.ts). Nenhum nome é escrito aqui.
  const barra = useBarraDoPapel(world, comContrato);
  const abas = barra.user && barra.papel ? barra.paraAsPecas(barra.tabs, badges) : undefined;
  // A seção visível do painel do parceiro (a mesma régua da barra de baixo): dá o nome da tela à faixa.
  const secao = useSecaoAncora(ANCORAS_PARCEIRO?.rota ?? "", ANCORAS_PARCEIRO?.ids ?? [], pathname);
  const [aberto, setAberto] = useState(false);
  const [grupo, setGrupo] = useState<string | null>(null);
  const abrir = useRef<HTMLButtonElement>(null);
  const fechar = useRef<HTMLButtonElement>(null);
  const sino = useAvisos();
  const avisos = sino.naoLidas;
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

  // E1487, emenda variante A (Daniel, 15/12): o menu é o do MODO ativo — o mesmo papel da barra de baixo e da faixa (a
  // regra que já existe: a área da tela, senão o modo guardado). Ao tocar outro papel no seletor, o seletor e a lista
  // mudam na hora (a transição do mockup A); o papel é gravado no perfil (o mesmo campo da escolha de papel), o menu fecha
  // e o site abre o Início desse modo sem recarregar.
  const troca = useTrocaPapel();
  const [pedido, setPedido] = useState<ModoDoMenu | null>(null);
  const modoDaBarra: ModoDoMenu = barra.papel ?? "morador";
  if (pedido && pedido === modoDaBarra && !troca.trocando) setPedido(null);
  const modo = pedido ?? modoDaBarra;
  const trocarModo = (papel: ModoDoMenu) => {
    if (troca.trocando) return;
    setPedido(papel);
    void troca.trocar(papel);
    window.setTimeout(() => setAberto(false), DURACAO_TROCA_DE_MODO_MS);
  };
  // E1487-A (o trio, ponto 3): o ponto do papel inativo lê a MESMA loja do sino (nunca outro número).
  const menu = menuUnico({ ...conta, modo, aguardando: sino.aguardando });
  // MU-3 (decisão do Gerente, fatia B): dentro do app, a versão dele (o User-Agent); no servidor e na hidratação, a do site.
  const versao = useSyncExternalStore(
    semAssinatura,
    () => versaoMostrada(navigator.userAgent),
    () => VERSAO_DA_VIVA,
  );
  const pessoa: PessoaDoMenu = { nome, papeis: linhaDosPapeis(conta), foto };
  const numeros: Partial<Record<ContadorMenu, number>> = { ...contagens, avisos };
  const numero = (k?: string) => (k ? (numeros[k as ContadorMenu] ?? 0) : 0);
  // E1427 produção (mapa do menu): um endereço antigo de "Visão geral" (?modo=) abre o Início do SEU papel pela mesma troca
  // do seletor (E1487 variante A). O resto dos destinos navega como link.
  const aoTocar = (href: string, e: React.MouseEvent) => {
    const modo = modoDaVisaoGeral(href);
    if (!modo) return;
    e.preventDefault();
    setAberto(false);
    // E1487 variante A: sem recarregar — a mesma troca do seletor.
    trocarModo(modo === "owner" ? "proprietario" : "morador");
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
      <PainelMenuUnico pessoa={pessoa} menu={{ ...menu, versao }} aberto={aberto} grupo={grupo} alternarGrupo={setGrupo} fechar={() => setAberto(false)} fecharRef={fechar} numero={numero} aoTocar={aoTocar} modoDaLista={menu.seletor ? modo : undefined} seletor={menu.seletor && <SeletorDeModoDoMenu seletor={menu.seletor} trocar={trocarModo} ocupado={!!troca.trocando} aoAnunciar={() => setAberto(false)} />} atual={pathname} />
    </>
  );
}
