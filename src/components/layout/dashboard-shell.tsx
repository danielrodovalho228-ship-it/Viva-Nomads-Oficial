"use client";

import { useEffect, useRef, useState } from "react";
import Link from "@/components/ui/link";
import { MarcaNavInterna } from "@/components/ui/voltar-celular";
import { VoltarAoSite } from "@/components/layout/voltar-ao-site";
import { TELAS_DE_ABA } from "@/lib/navegacao/voltar-painel";
import { VoltarPainel } from "@/components/layout/voltar-painel";
import { usePathname, useRouter } from "next/navigation";
import { Menu, LogOut, Plus } from "lucide-react";
import { Logo } from "@/components/ui/logo";
import { Avatar } from "@/components/ui/avatar";
import { useAuthStore, type SessionUser, type ViewMode } from "@/lib/store";
import { lerFotoAvatar, gravarFotoAvatar } from "@/lib/foto-avatar-cache";
import { lerMeuAvatar } from "@/lib/sessao/leituras-da-casca";
import { FOTO_ATUALIZADA } from "@/components/account/foto-perfil";
import { salvarModo } from "@/lib/salvar-modo";
import { AguardarLigacao, ConfirmarLigacao } from "@/components/papel/confirmar-ligacao";
import { DESTINO_AO_FICAR, caminhoDoPapel, temImovelDaLeitura } from "@/lib/papel/confirmar-ligacao";
import { useLeituraDaCasca } from "@/lib/papel/leitura-da-casca";
import { sairDaCasca } from "@/lib/sessao/sair-da-casca";
import { EVENTO_AVISO_ASSINATURA } from "@/components/contrato/aviso-assinatura";
import {
  CONTADORES_VAZIOS,
  EVENTOS_CONTADORES,
  INTERVALO_CONTADORES_MS,
  ROTA_CONTADORES,
  badgeDaEquipe,
  camposNaoLidos, normalizarContadores, portaDosIniciais,
  type ContadoresPainel,
} from "@/lib/painel/contadores";
import { useViewMode, identidadeUsuario, nomeAvatarExibicao } from "@/lib/roles";
import { MobileTabBar } from "@/components/layout/mobile-tab-bar";
import { MolduraAssistente, ehAssistenteCadastro } from "@/components/layout/moldura-assistente";
import { CascaCentral } from "@/components/layout/casca-central";
import { ehTelaDaCentral } from "@/lib/central/casca-central";
import { PularParaConteudo } from "@/components/layout/pular-para-conteudo";
import { AppHeader } from "@/components/app/app-header";
import { useDemoMode, DemoToggle, DemoBanner, useDisplayUser } from "@/lib/demo/demo-mode";
import { MenuCascata } from "@/components/layout/menu-cascata";
import { ANUNCIAR, destinoForaDoPapel, menuDoPainel } from "@/config/menu-painel";
import { barraAdminPara, MINHA_CONTA_ADMIN } from "@/config/menu-admin";
import { PapelAtivo, SeloEquipe } from "@/components/layout/papel-ativo";
import { papelDaBarra, tituloDaTelaApp } from "@/lib/nav-mobile";
import { ProvedorContaDaCasca } from "@/components/account/conta-da-casca";
import { useParceiroAprovado, usePreferenciaParceiro } from "@/lib/use-papel-barra";
import { SubabasPainel } from "@/components/layout/topo-dono";
import { MenuUnicoDaCasca } from "@/components/menu-unico/menu-unico-da-casca";
import { modoDaVisaoGeral } from "@/lib/menu-unico/menu-unico";
import { PROGRAMA_INDICACAO } from "@/lib/flags";
import { abasDoPapelPainel, itensDaEquipe, type ItemConta } from "@/config/abas-painel";
import { contaDaCasca } from "@/lib/conta/menu-conta-casca";
import { cn } from "@/lib/utils";
import { useContadoresIniciais } from "@/components/painel/contadores-iniciais";
import { esperaRetentativaContadores } from "@/lib/painel/retentativa-contadores";
import { FaixaCritico } from "@/components/painel/sino-avisos";
import { useSomDeMensagemNova } from "@/components/painel/som-mensagem";
import { GravarLarguraDaTela } from "@/components/account/largura-e-ancora";

/**
 * REGRA PERMANENTE (0.5) — integridade da casca do dashboard:
 *  1. Todo `href` de item de menu aponta para uma rota INTERNA do grupo de
 *     layout (dashboard): `/dashboard/*`, `/qualificar` ou `/admin*`. Assim a
 *     tela sempre abre DENTRO da casca (menu lateral + topo), nunca "solta".
 *  2. Rota nova do painel nasce em `src/app/(dashboard)/…` — jamais em (public).
 *  3. Rota de menu cuja tela ainda não existe usa <EmConstrucao/> dentro do
 *     layout — nunca 404, página em branco ou rota pública.
 *  O e2e `qa-full.mjs` verifica que nenhum item de menu renderiza fora da casca.
 *
 * O menu em si (cascata, conta única — ordem 9f3085d8): os itens por papel em config/menu-por-papel.ts e a
 * montagem em config/menu-painel.ts (Prompt 42, item 3).
 */

/** Para onde o convite leva ao ativar o segundo papel. */
/** Rotas exclusivas de cada papel (a verificação é compartilhada — adapta por
 *  modo). Acessá-las por URL no modo errado redireciona para a Visão geral. */
const OWNER_ONLY = [
  "/qualificar",
  "/dashboard/imoveis",
  "/dashboard/ganhos",
  "/dashboard/leads",
  "/dashboard/orcamentos",
  "/dashboard/fechamento",
  "/dashboard/reembolsos",
  "/dashboard/assinatura",
  "/dashboard/pedidos-cidade",
  "/dashboard/garantias",
];
const TENANT_ONLY = [
  "/dashboard/favoritos",
  "/dashboard/comparar",
  "/dashboard/buscas",
  "/dashboard/locacoes",
  "/dashboard/pedidos",
  "/dashboard/candidaturas",
];

// A 1.ª leitura dos contadores pela rota, numa carga completa, repetia a que o layout acabou de fazer no servidor
// (PROP-0). A marca é da carga (do módulo), não da montagem: uma casca que volte a montar sem carga nova lê pela rota.
const portaDaCarga = portaDosIniciais();

export function DashboardShell({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  // F13: o drawer fecha quando a rota muda (não no clique, que desmontava o Link antes de navegar).
  const [pathnameDrawer, setPathnameDrawer] = useState(pathname);
  if (pathnameDrawer !== pathname) {
    setPathnameDrawer(pathname);
    setOpen(false);
  }

  const router = useRouter();
  const { signOut, setActiveMode } = useAuthStore();
  const { mode, isOwner, isTenant, ligacaoPorConfirmar: porConfirmar, ligacaoAguardando: aguardando, ligacaoPendente: pendente } = useViewMode();

  // Identidade de EXIBIÇÃO (fronteira demo/real): o AuthGuard garante usuário na
  // casca; a persona demo ("Marcos") só entra quando o modo demo vale. Nunca um
  // nome fictício para conta real. Fallback neutro (nome vazio), jamais DEMO_USER.
  const displayUser = useDisplayUser();
  const display: SessionUser =
    displayUser ?? { id: "", name: "", email: "", role: "tenant" };
  const plan = display.plan ?? "free";
  // Identidade do rodapé/avatar (fonte única): nome do perfil; sem nome, o
  // "usuário" do e-mail (parte antes do @) — identifica sem expor o e-mail
  // inteiro; só então cai no rótulo neutro. NUNCA o e-mail cru.
  const nomeSidebar = identidadeUsuario(displayUser);
  // CONTA-A: o rosto do avatar só usa o nome do perfil; sem nome, a silhueta (nunca letras do e-mail).
  // E788: o avatar usa o nome COMPLETO (a mesma fonte do Perfil) — antes o primeiro nome dava "C" aqui e "CQ" no Perfil.
  const nomeAvatar = nomeAvatarExibicao(displayUser);

  // Minha própria foto de perfil (opcional) para o avatar do topo.
  const [myPhoto, setMyPhoto] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    // E698: a última foto conhecida desta conta já na 1ª pintura (a leitura do servidor confirma ou limpa em seguida).
    const guardada = lerFotoAvatar(displayUser?.id);
    if (guardada) void Promise.resolve().then(() => alive && setMyPhoto(guardada));
    lerMeuAvatar(displayUser?.id)
      .then((r) => {
        if (alive) setMyPhoto(r.url);
        if (alive && displayUser?.id) gravarFotoAvatar(displayUser.id, r.url);
      })
      .catch(() => {});
    // CONTA-A: a foto nova (ou removida) aparece na hora no selo do cabeçalho.
    const aoMudar = (e: Event) => {
      const url = (e as CustomEvent<{ url: string | null }>).detail?.url ?? null;
      setMyPhoto(url);
      gravarFotoAvatar(displayUser?.id, url);
    };
    window.addEventListener(FOTO_ATUALIZADA, aoMudar);
    return () => {
      alive = false;
      window.removeEventListener(FOTO_ATUALIZADA, aoMudar);
    };
  }, [displayUser?.id]);

  // Prompt 42, item 5: os números e o contexto do menu vêm de UM GET (/api/painel/contadores) — não mais de ~8 server
  // actions a cada troca de rota (POSTs que a navegação abortava e que disputavam a fila com as ações da tela). Lê ao
  // montar, ao voltar o foco, a cada minuto com a aba visível, ao entrar/sair da área de imóveis (o 1º anúncio revela as
  // seções de dono) e quando uma tela avisa (fila de documentos, assinatura do contrato, EVENTO_CONTADORES).
  // PROP-0: o contexto do menu chega do servidor (layout) na 1ª pintura; sem ele, vazio como antes.
  const contadoresIniciais = useContadoresIniciais();
  const [contadores, setContadores] = useState<ContadoresPainel>(contadoresIniciais ?? CONTADORES_VAZIOS);
  const [releitura, setReleitura] = useState(0);
  // E445 item 6: o som só compara leituras REAIS (a do servidor na 1ª pintura ou a da rota) — nunca o vazio inicial.
  const [lido, setLido] = useState(contadoresIniciais !== null);
  // §67: "tem imóvel" LIDO de verdade (o servidor na 1ª pintura, ou a rota sem o campo em naoLidos) — até lá o modo não se
  // decide pela ligação do dono (useViewMode → estadoDaLigacao "aguardar"). Só a casca escreve; não se grava nada.
  const [temImovelLido, setTemImovelLido] = useState(temImovelDaLeitura(contadoresIniciais) !== null);
  useSomDeMensagemNova(lido ? contadores.mensagensRecebidas : null);
  const naAreaDeImoveis = pathname.startsWith("/dashboard/imoveis");
  // E653: a falha seguida da leitura tenta de novo logo (esperas crescentes) — antes ficava "vazio" (selo do sino em 0, menu
  // de conta nova) até o próximo minuto ou foco.
  const falhasContadores = useRef(0);
  const iniciaisDaCarga = useRef(contadoresIniciais);
  useEffect(() => {
    if (!displayUser?.id) return;
    if (portaDaCarga.dispensar(iniciaisDaCarga.current)) return;
    const controle = new AbortController();
    let espera: ReturnType<typeof setTimeout> | undefined;
    const falhou = () => {
      const ms = esperaRetentativaContadores(falhasContadores.current++);
      if (ms !== null) espera = setTimeout(() => setReleitura((n) => n + 1), ms);
    };
    fetch(ROTA_CONTADORES, { cache: "no-store", credentials: "same-origin", signal: controle.signal })
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (!json) return falhou();
        // E1093: o campo do contexto que o servidor não leu fica com o que a casca já sabia ("não li" não é "não tem"),
        // e a leitura repete-se logo, com as mesmas esperas da falha.
        setContadores((antes) => normalizarContadores(json, antes));
        setLido(true);
        if (!camposNaoLidos(json).includes("temImovel")) setTemImovelLido(true);
        if (camposNaoLidos(json).length) falhou();
        else falhasContadores.current = 0;
      })
      .catch((e: unknown) => {
        // O abort da limpeza do efeito (troca de rota) não é falha da leitura.
        if ((e as { name?: string } | null)?.name !== "AbortError") falhou();
      });
    return () => {
      controle.abort();
      if (espera) clearTimeout(espera);
    };
  }, [displayUser?.id, naAreaDeImoveis, releitura]);
  useEffect(() => {
    // Foco e "aba visível" chegam juntos ao voltar para a aba: uma leitura só a cada 2 s por esse caminho.
    let ultima = 0;
    const ler = () => {
      ultima = Date.now();
      setReleitura((n) => n + 1);
    };
    const aoMudar = ler;
    const aoVoltar = () => {
      if (document.visibilityState === "visible" && Date.now() - ultima > 2000) ler();
    };
    const eventos = [...EVENTOS_CONTADORES, EVENTO_AVISO_ASSINATURA];
    for (const e of eventos) window.addEventListener(e, aoMudar);
    window.addEventListener("focus", aoVoltar);
    document.addEventListener("visibilitychange", aoVoltar);
    const relogio = window.setInterval(aoVoltar, INTERVALO_CONTADORES_MS);
    return () => {
      for (const e of eventos) window.removeEventListener(e, aoMudar);
      window.removeEventListener("focus", aoVoltar);
      document.removeEventListener("visibilitychange", aoVoltar);
      window.clearInterval(relogio);
    };
  }, []);
  const {
    contratosParaAssinar,
    propostasAguardando,
    documentosPendentes: docsPendentes,
    aprovacoesPendentes,
    temImovel,
    imoveisAtivos,
    parceiro,
    estadiaAtiva,
  } = contadores;

  useEffect(() => {
    useLeituraDaCasca.setState({ temImovel: temImovelLido ? temImovel : null });
  }, [temImovelLido, temImovel]);
  useEffect(() => () => useLeituraDaCasca.setState({ temImovel: null }), []);
  const menu = menuDoPainel({ temImovel, admin: display.role === "admin", estadiaAtiva, plano: plan, imoveisAtivos, parceiro, modo: mode === "owner" ? "owner" : "tenant" });
  // ADMIN-1: em /admin* a barra mostra SÓ o admin (grupos da barra-alvo), com "Minha conta →" no rodapé; em
  // /dashboard* o admin vê as áreas de usuário e um item "Painel admin".
  const naAreaAdmin = pathname.startsWith("/admin");
  /**
   * E190 (QA 25/10): a troca pedida pela pessoa (menu da Conta) vale de primeira. Antes, trocar o modo NA TELA ATUAL
   * fazia a guarda de rota e o SincronizarPapel (que acertam o papel pela área da página) verem uma tela do outro
   * papel — ex.: Favoritos no "Modo proprietário" — e gravarem o papel antigo de volta: o 1º toque só recarregava a
   * home do morador. Agora a escolha é gravada no perfil (com a anotação local da troca pendente) e o Início abre numa
   * navegação nova, que já nasce no modo escolhido.
   */
  // E1487, emenda variante A (Daniel, 15/12): a troca abre o Início do modo DENTRO do site, sem recarregar — o modo vai
  // para o quadro (a barra, a faixa e o menu mudam na hora) e é gravado no perfil.
  // §44 regra 2: "Mudar para …" na confirmação da ligação — a troca explícita (gravada como a do seletor), na mesma página.
  async function confirmarLigacao(alvo: ViewMode) {
    setActiveMode(alvo);
    useAuthStore.setState({ papelConhecido: true }); // E1026: o «Mudar» é papel conhecido (vence o parceiro que o servidor leu)
    await salvarModo(alvo).catch(() => {});
  }
  async function irParaModo(alvo: ViewMode) {
    setActiveMode(alvo);
    useAuthStore.setState({ papelConhecido: true });
    await salvarModo(alvo).catch(() => {});
    router.replace("/dashboard");
  }
  // E1427 produção (mapa do menu): cada "Visão geral" leva ao Início do SEU papel (/dashboard?modo=…). O toque no menu
  // grava o modo ali mesmo (menu-unico-da-casca); quem CHEGA por endereço (página pública com sessão, link guardado)
  // monta a casca e tem o modo acertado aqui, uma vez (E1487 variante A: o interruptor antigo está estacionado; o endereço
  // antigo abre o Início do modo pedido). Lê window.location (sem Suspense).
  useEffect(() => {
    const alvo = modoDaVisaoGeral(`${window.location.pathname}${window.location.search}`);
    if (alvo) void irParaModo(alvo);
  }, []);
  const badges = { "admin-documentos": docsPendentes, "admin-agentes": aprovacoesPendentes, "contratos-inquilino": contratosParaAssinar, "propostas-inquilino": propostasAguardando };

  // Guarda de rota por papel (B1). Ao abrir por URL/deep-link uma tela exclusiva
  // do OUTRO modo, a regra deixou de ser "sempre redireciona": se a conta TEM o
  // papel daquela rota, o modo TROCA para o certo (e grava no perfil) e a tela
  // abre — um link de proprietário nunca cai na visão de inquilino. Só quando a
  // conta não tem o papel é que volta para a Visão geral. Rotas compartilhadas
  // (mensagens, conta, indicações, solicitações, verificação) valem nos dois.
  // Guarda de rota por papel. Prompt 43 (conta única, sem seletor): o CONTEXTO da tela decide o papel. Rota
  // exclusiva do outro modo → troca o modo para o da tela (e grava no perfil) quando a conta tem o papel; senão vai
  // ao convite (destinoForaDoPapel). Nunca expulsa para o Início só porque o modo mudou (ex.: a leitura do perfil
  // chegando depois da navegação).
  useEffect(() => {
    const exclusive = mode === "owner" ? TENANT_ONLY : OWNER_ONLY;
    const hits = exclusive.some((p) => pathname === p || pathname.startsWith(p + "/"));
    if (!hits) return;
    const target: ViewMode = mode === "owner" ? "tenant" : "owner";
    const contaTemPapel = target === "owner" ? isOwner : isTenant;
    // E653: este guarda era um 2º escritor do modo (gravava no perfil sem clique da pessoa). Quem tem o papel não é
    // mexido: a URL da área já decide o modo (E497) e a troca é só a explícita. Só quem NÃO tem o papel é desviado.
    if (!contaTemPapel) router.replace(destinoForaDoPapel(pathname));
  }, [pathname, mode, isOwner, isTenant, router]);

  // Modo demonstração (admin): aceita ?demo=1 / ?demo=0 na URL (estado é de
  // sessão — lib/demo/demo-mode). Lê window.location para não exigir Suspense.
  const { admin, setOn: setDemoOn } = useDemoMode();
  useEffect(() => {
    if (!admin) return;
    const q = new URLSearchParams(window.location.search).get("demo");
    if (q === "1") setDemoOn(true);
    else if (q === "0") setDemoOn(false);
  }, [admin, setDemoOn]);

  async function handleSignOut() {
    // E1427: a mesma sequência do Sair nas páginas públicas (lib/sessao/sair-da-casca): token de push deste aparelho,
    // saída de facto (E1321), store e página inicial.
    await sairDaCasca(signOut, (href) => router.push(href));
  }

  /**
   * Conta única, ainda sobre os dois modos (o Renato A remove o modo depois): o menu
   * mostra tudo junto, então ao abrir uma tela de dono/morador a casca acerta o modo.
   * Conta que já tem o papel: o próprio guarda troca o modo (link normal). Conta sem o
   * papel (ex.: quem nunca anunciou tocando em "Anunciar meu imóvel"): troca aqui antes.
   */
  async function aoNavegar(href: string, e: React.MouseEvent) {
    const rota = href.split("#")[0];
    if (rota === pathname) setOpen(false);
    const de = (lista: string[]) => lista.some((p) => rota === p || rota.startsWith(p + "/"));
    const alvo: ViewMode | null = de(OWNER_ONLY) ? "owner" : de(TENANT_ONLY) ? "tenant" : null;
    if (!alvo || alvo === mode) return;
    const temPapel = alvo === "owner" ? isOwner : isTenant;
    if (temPapel) return;
    e.preventDefault();
    setActiveMode(alvo);
    useAuthStore.setState({ papelConhecido: true }); // E1026: a troca da pessoa é papel conhecido (vence o que o servidor leu)
    await salvarModo(alvo).catch(() => {});
    router.push(href);
  }

  // Conta única (ordem a8c05cd0): sem seletor Inquilino/Proprietário no cabeçalho.
  const chipModo = <DemoToggle />;
  // Prompt 41: cabeçalho com foto pequena + papel ativo (o mesmo da barra inferior), sem faixa extra; leva ao Perfil.
  const parceiroAprovado = useParceiroAprovado();
  const preferenciaParceiro = usePreferenciaParceiro();
  // §44 regra 2: com a ligação por confirmar, o papel do topo e da conta não segue a área da URL.
  const caminhoPapel = caminhoDoPapel(pathname, pendente);
  const papelAtivo = papelDaBarra({ admin: display.role === "admin", modo: mode === "owner" ? "owner" : "tenant", parceiroAprovado, preferenciaParceiro, pathname: caminhoPapel });
  // Mockup perfil-01 (decisão de 24/10: nestas telas vale o desenho): o cabeçalho mostra a foto também na Conta.
  // E783 (Daniel, 09/11): a foto do cabeçalho aparece em TODAS as telas, inclusive Conta e Perfil. O E55 (24/10) trocava a miniatura
  // por iniciais na tela Perfil e fazia a foto "sumir" ao entrar na Conta; a iniciais ficam só para quem não tem foto.
  const fotoNav = myPhoto;

  // MENUS-5 / MORADOR-NAV: fora do /admin, TODO papel navega pelas abas da fonte única (config/abas-painel.ts) — no
  // computador, abas no topo + sino + "Conta ▾" (sem barra lateral); no celular, a barra de baixo + o avatar do topo,
  // que abre a mesma Conta. Nada do dono no modo morador e vice-versa (E167). A barra lateral fica só no /admin.
  // E1371: o papel do topo e o menu da Conta saem de uma rotina só (lib/conta/menu-conta-casca), que põe o caminho para o
  // painel do parceiro em todas as páginas das contas de parceiro aprovado.
  const { papelTopo, itensConta } = contaDaCasca({ admin: display.role === "admin", modo: mode === "owner" ? "owner" : "tenant", parceiroAprovado, preferenciaParceiro, pathname: caminhoPapel, temImovel });
  const comContrato = estadiaAtiva || contratosParaAssinar > 0;
  // E1427 (Daniel, 11/12 — menu único): fora do /admin, a faixa curta (sino · nome da tela · foto · ≡) fica em TODAS as
  // telas, no celular e no computador, e o ≡ abre o painel pela direita com tudo o que a conta tem (a Conta incluída). A
  // barra de baixo fica só com os botões de trabalho. O /admin mantém a sua estrutura (barra lateral e ☰ à esquerda).
  const abasTopo = abasDoPapelPainel(papelTopo, { comContrato });
  const aoAcaoConta = (acao: NonNullable<ItemConta["acao"]>) => {
    if (acao === "sair") handleSignOut();
    else void irParaModo(acao === "modo-morador" ? "tenant" : "owner");
  };
  // E788: na área da equipe o selo é o avatar que abre o menu da Conta (antes, texto inerte).
  const papelChip = papelAtivo ? (
    <PapelAtivo papel={papelAtivo} nome={nomeAvatar} foto={fotoNav} />
  ) : (
    <SeloEquipe nome={nomeAvatar} foto={fotoNav} itens={itensDaEquipe()} onAcao={aoAcaoConta} />
  );
  const menuUnico = papelTopo ? (
    <MenuUnicoDaCasca
      nome={nomeAvatar}
      foto={fotoNav}
      conta={{ morador: true, proprietario: temImovel, avaliador: parceiroAprovado, equipe: display.role === "admin", estadiaAtiva, imoveisAtivos, indicacoes: PROGRAMA_INDICACAO }}
      titulo={tituloDaTelaApp(pathname, abasTopo)}
      contagens={{ propostas: propostasAguardando, contratos: contratosParaAssinar }}
      world={mode === "owner" ? "owner" : "tenant"}
      comContrato={comContrato}
      badges={{ equipe: badgeDaEquipe(contadores) }}
    />
  ) : null;

  const sidebar = (
    <div className="flex h-full flex-col">
      <div className="flex h-16 shrink-0 items-center overflow-hidden border-b border-white/10 px-4">
        <Logo light prefetch={false} className="max-w-full" />
      </div>
      <nav aria-label="Menu do painel" className="flex-1 overflow-y-auto p-3">
        {/* Quem ainda não anunciou: entrada direta para anunciar (as seções de dono
            aparecem no menu depois do primeiro anúncio). */}
        {!naAreaAdmin && !temImovel && display.role !== "admin" && (
          <Link
            href={ANUNCIAR.href!}
            onClick={(e) => aoNavegar(ANUNCIAR.href!, e)}
            data-testid="menu-anunciar"
            className="mb-3 flex items-center justify-center gap-2 rounded-lg bg-champagne px-3 py-3 text-sm font-semibold text-forest transition-colors hover:bg-white"
          >
            <Plus className="h-4 w-4" />
            {ANUNCIAR.rotulo}
          </Link>
        )}
        <MenuCascata itens={naAreaAdmin ? [...barraAdminPara({ observadorQa: contadores.observadorQa })] : menu} pathname={pathname} badges={badges} aoNavegar={aoNavegar} />
        {naAreaAdmin && (
          // Troca de documento (não pelo roteador): uma Server Action pendente do /admin devolvia a URL para a tela
          // anterior depois de abrir a Conta (mesma causa descrita em dashboard/conta/page.tsx).
          <a href={MINHA_CONTA_ADMIN.href} className="mt-3 flex min-h-11 items-center rounded-lg px-3 text-sm font-semibold text-white/80 hover:bg-white/10 hover:text-white" data-testid="admin-minha-conta">
            {MINHA_CONTA_ADMIN.rotulo}
          </a>
        )}
      </nav>
      <div className="border-t border-white/10 p-3">
        <div className="flex items-center gap-3 px-3 py-2">
          {/* C7b: sem o selo do papel (a 36 px a lupa virava um rabisco "Q"); o papel já aparece no cabeçalho. */}
          <span className="contents" data-testid="barra-avatar">
            <Avatar name={nomeAvatar} size={36} photoUrl={fotoNav ?? undefined} />
          </span>
          <div className="min-w-0 text-xs">
            {/* Item 4: nunca o e-mail cru — nome do perfil ou rótulo neutro. */}
            <p className="truncate font-medium text-white">{nomeSidebar}</p>
          </div>
        </div>
        <button
          onClick={handleSignOut}
          className="flex w-full items-center gap-3 rounded-lg px-3 py-3 text-sm font-medium text-white/80 hover:bg-white/10 hover:text-white"
        >
          <LogOut className="h-4.5 w-4.5" />
          Sair
        </button>
      </div>
    </div>
  );

  // CADASTRO-MOLDURA (E89): no assistente de cadastro, a casca do painel sai de cena (topo mínimo e rodapé do fluxo).
  if (ehAssistenteCadastro(pathname)) return <MolduraAssistente>{children}</MolduraAssistente>;
  // Central da equipe (Pista 4 no #4610, decisão do Gerente de 12/12): nas telas da Central, o cabeçalho do mockup
  // aprovado no lugar da casca do admin (sem barra lateral, hambúrguer, "Equipe ▾" nem "‹ Voltar ao site").
  if (ehTelaDaCentral(pathname)) return <CascaCentral>{children}</CascaCentral>;

  return (
    // App-shell: no desktop a altura trava na viewport e SÓ o conteúdo (main)
    // rola — a sidebar e as barras do topo ficam fixas. Em mobile/print volta ao
    // fluxo normal (rolagem da página inteira).
    <div className="flex min-h-screen w-full bg-surface-2 lg:h-screen lg:overflow-hidden print:h-auto print:overflow-visible">
      {/* E976, parte 2: o painel logado ganha o link de salto, o primeiro focável da tela (é fixo: não ocupa lugar). */}
      <PularParaConteudo />
      {/* Sidebar desktop — fixa (altura da viewport). */}
      {!papelTopo && <aside className="web-only hidden w-64 shrink-0 bg-forest lg:block lg:h-screen print:hidden" data-testid="barra-lateral">{sidebar}</aside>}

      {/* Drawer mobile */}
      {open && !papelTopo && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-black/50" onClick={() => setOpen(false)} />
          <aside className="absolute left-0 top-0 h-full w-64 bg-forest">{sidebar}</aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col lg:overflow-hidden print:overflow-visible">
        {/* Topbar mobile (logo + menu) */}
        {/* Modo app: cabeçalho curto (voltar + título), no lugar do topo do site. */}
        {/* E1427: fora do /admin, a faixa do menu único (a mesma no site e no app). No /admin, o cabeçalho da equipe. */}
        {menuUnico ?? <AppHeader direita={<>{papelChip}{chipModo}</>} abas={abasTopo} />}
        {/* O interruptor do modo demonstração (só o admin o vê) fica debaixo da faixa, fora do desenho dela. */}
        {menuUnico && <div className="flex justify-end px-4 pt-2 empty:hidden print:hidden">{chipModo}</div>}

        {/* O topo da equipe (/admin): logo, selo e o ☰ da gaveta. Fora do /admin, a faixa do menu único (acima). */}
        {!papelTopo && (
        <div className="web-only flex h-16 items-center justify-between gap-2 border-b border-sage-200 bg-white px-4 sm:px-8 lg:h-12 lg:justify-end print:hidden" data-testid="topo-celular">
          {/* E1046: `min-h-11` dá os 44 px à própria âncora (eram 32); o símbolo e o nome ficam centrados nela, e a barra
              tem 64 px, por isso o desenho não muda. É o mesmo conserto do E960 no logo do site público. */}
          <Logo prefetch={false} className="min-h-11 lg:hidden" />
          <div className="flex items-center gap-2">
            {papelChip}
            {chipModo}
            {/* Só na área da equipe: o menu lateral. */}
            <button
              className="grid h-10 w-10 place-items-center rounded-lg text-forest lg:hidden"
              onClick={() => setOpen(true)}
              aria-label="Abrir menu"
              data-testid={naAreaAdmin ? "admin-abrir-menu" : undefined}
            >
              <Menu className="h-6 w-6" />
            </button>
          </div>
        </div>
        )}

        {/* E73 (QA 24/10): nas telas da equipe (/admin), "‹ Voltar ao site" fica à vista. E176 (D3): a navegação da equipe tem
            UM caminho só — o hambúrguer do topo abre a gaveta (saiu o segundo botão de menu). E784 (reprovado a 1920 px): a
            faixa com o link vale em TODAS as larguras (antes `lg:hidden`: no computador não havia saída para o site). */}
        {pathname.startsWith("/admin") && (
          <nav aria-label="Navegação da equipe" className="web-only flex items-center justify-between gap-2 border-b border-sage-200 bg-white px-4 py-1 print:hidden" data-testid="admin-nav-celular">
            <VoltarAoSite />
          </nav>
        )}

        {/* Aviso fixo do modo demonstração (só aparece quando ligado). */}
        <DemoBanner />

        {/* Folga no fim (sm+: --folga-flutuante = 112 px) e scroll-padding no contêiner que rola (lg): o botão flutuante "Fale com a
            Viva" (48 px, 24 px acima da borda) nunca fica por cima da última ação da tela (t241: "Salvar qualificação"
            coberto a 1280 px depois que os botões passaram a 56 px no #953). */}
        {/* E69: marca a navegação interna para o "voltar" das subtelas no celular. */}
        <MarcaNavInterna />
        <main key={mode} id="conteudo" tabIndex={-1} data-painel-main className="mode-transition min-w-0 flex-1 outline-none p-4 pb-[calc(var(--folga-flutuante-celular)+env(safe-area-inset-bottom))] sm:p-8 sm:pb-(--folga-flutuante) lg:overflow-y-auto lg:scroll-pb-28 print:overflow-visible" data-tela-aba={TELAS_DE_ABA.includes(pathname.replace(/\/+$/, "")) ? "" : undefined}>
          {papelTopo && <SubabasPainel papel={papelTopo} abas={abasTopo} pathname={pathname} />}
          {/* E444 item 4: crítico não resolvido = faixa no topo, com o botão da ação (some quando a ação é feita). */}
          {papelTopo && <FaixaCritico pathname={pathname} modo={mode === "owner" ? "owner" : "tenant"} />}
          {/* E720: o "← Voltar" padrão de toda tela interna (menos as que já têm o próprio). */}
          <VoltarPainel />
          {/* E1404: a tela Conta mostra os atalhos do avatar (modo, Parceiro, Ajuda, Painel admin) — os mesmos da casca. */}
          {/* §44 regra 2: a ligação para o outro modo pergunta antes de trocar (a página só abre depois do "Mudar"). */}
          {porConfirmar ? (
            <ConfirmarLigacao alvo={porConfirmar} atual={mode} aoMudar={() => void confirmarLigacao(porConfirmar)} aoFicar={() => router.replace(DESTINO_AO_FICAR)} />
          ) : aguardando ? (
            // §67: a ligação do dono com os contadores por chegar — o modo fica o guardado e nada se grava até à leitura.
            <AguardarLigacao />
          ) : (
            <ProvedorContaDaCasca value={{ itens: itensConta, onAcao: aoAcaoConta }}>{children}</ProvedorContaDaCasca>
          )}
          {/* Espaço para a barra inferior não cobrir o conteúdo (só mobile). */}
          <div className="vn-tabbar-spacer h-20 md:hidden print:hidden" aria-hidden />
        </main>
      </div>

      {/* Barra inferior do app (ciente do modo); esconde-se no desktop e nas
          telas de fluxo. Verde = inquilino, âmbar = proprietário. */}
      {/* E798: a largura da tela vai num cookie (o proxy decide /dashboard/conta no servidor). */}
      <GravarLarguraDaTela />
      <MobileTabBar world={mode === "owner" ? "owner" : "tenant"} badges={{ equipe: badgeDaEquipe(contadores) }} comContrato={comContrato} />
    </div>
  );
}
