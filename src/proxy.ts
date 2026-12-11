import { type NextRequest, NextResponse } from "next/server";
import { rotaDetalheContrato } from "@/lib/contrato-rota";
import { destinoLeitorQa, rotaLeitorQa } from "@/lib/notifications/caixa-teste";
import { createServerClient } from "@supabase/ssr";
import { cookiesRenovados } from "@/lib/supabase/cookies-renovados";
import { COOKIE_TELA, COOKIE_VEIO_DA_CONTA, marcaDoRedirecionamentoDaConta, redirecionamentoDaConta, secaoDaContaInexistente } from "@/lib/conta/redirecionar-no-servidor";
import {
  isInternalPath,
  acessoInterno,
  INVESTIDOR_COOKIE,
  SOCIOS_COOKIE,
  SOCIOS_UNLOCK_PATH,
} from "@/lib/socios/access";
import { COOKIE_ADMIN_ATIVO, LIMITE_OCIOSO_ADMIN_MS, sessaoAdminOciosa } from "@/lib/admin/sessao-ociosa";
import { APP_COOKIE, appHome, isAppUserAgent, isMarketingPath } from "@/lib/app-mode";
import { destinoAposLogin } from "@/lib/destino-login";
import { rotaProtegida } from "@/lib/auth/rota-protegida";
import { pedidoNovoNoPainel } from "@/lib/auth/pedido-novo-no-painel";
import { ancoraDaSessao, saidaPorTempo, sessaoVencida } from "@/lib/auth/sessao-vencida";
import { ancoraDaSessao, recusaPorTempoNoAuth, saidaPorTempo, sessaoVencida } from "@/lib/auth/sessao-vencida";
import { apagarCookiesDaSessao, claimsDoCookie, limparSeASaidaFalhou } from "@/lib/auth/sessao-do-cookie";
import { precisaVerificarUsuario, requisicaoPrefetch, temCookieSessao } from "@/lib/login-celular";
import { CABECALHO_TRAFEGO, COOKIE_TRAFEGO, VALOR_E2E, ehTrafegoE2e } from "@/lib/eventos/trafego";
import { decidirPortaoMfa, mfaAdminObrigatoria, rotaLivreDeAal2, urlAtivar2fa, urlVerificarCodigo } from "@/lib/admin/mfa";

/**
 * Papel para a aba inicial do APP: preferência salva, senão o papel de
 * cadastro (owner/admin → proprietário). Sem sessão → null (boas-vindas).
 */
async function papelDoApp(request: NextRequest): Promise<"owner" | "tenant" | null> {
  const supaUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supaKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!supaUrl || !supaKey) return "tenant";
  // Sem cookie de sessão não há usuário: dispensa a ida ao servidor de autenticação (ordem 0f66a754).
  if (!precisaVerificarUsuario(request.cookies.getAll())) return null;
  const supabase = createServerClient(supaUrl, supaKey, {
    cookies: { getAll: () => request.cookies.getAll(), setAll: () => {} },
  });
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;
  const { data: p } = await supabase
    .from("profiles")
    .select("role, preferred_mode")
    .eq("id", user.id)
    .maybeSingle();
  if (p?.preferred_mode === "owner" || p?.preferred_mode === "tenant") return p.preferred_mode;
  return p?.role === "owner" || p?.role === "admin" ? "owner" : "tenant";
}

/**
 * Proxy (Next.js 16) — substitui a antiga convenção `middleware`.
 * Protege rotas privadas no servidor a cada requisição.
 * E288-B: requisição da suíte automática (cabeçalho x-vn-origem: e2e) ganha o cookie vn_trafego=e2e, legível no
 * navegador — os eventos e o Vercel Analytics que a página disparar depois saem marcados como de teste.
 */
export async function proxy(request: NextRequest) {
  const resposta = await proteger(request);
  if (ehTrafegoE2e(request.headers.get(CABECALHO_TRAFEGO), null) && request.cookies.get(COOKIE_TRAFEGO)?.value !== VALOR_E2E) {
    resposta.cookies.set(COOKIE_TRAFEGO, VALOR_E2E, { path: "/", sameSite: "lax", maxAge: 60 * 60 * 24 });
  }
  return resposta;
}

/**
 * E1320 — na saída pública que não consulta o Auth (marketing): sem rede, só com o amr do próprio token. Sessão vencida
 * → os cookies da sessão saem desta resposta e a página serve-se a um visitante. Sem amr com hora não decide aqui (a
 * reserva pede o Auth): o cliente do servidor aplica a regra na mesma.
 */
function semSessaoVencida(request: NextRequest, resposta: NextResponse): NextResponse {
  const claims = claimsDoCookie(request.cookies.getAll());
  if (!claims || ancoraDaSessao(claims, null).fonte !== "amr" || !sessaoVencida(claims, null, Date.now())) return resposta;
  return apagarCookiesDaSessao(request.cookies.getAll(), resposta);
}

async function proteger(request: NextRequest): Promise<NextResponse> {
  const { pathname } = request.nextUrl;

  // ── MODO APP (Android/iPhone) ─────────────────────────────────────────────
  // Dentro do app, páginas de marketing não existem: vão para a aba inicial do
  // papel. Roda ANTES de tudo (inclusive do portão dos sócios). No site normal,
  // só lê um cookie/cabeçalho e segue.
  const ehApp =
    request.cookies.get(APP_COOKIE)?.value === "1" || isAppUserAgent(request.headers.get("user-agent"));
  if (ehApp && pathname === "/app/boas-vindas") {
    const papel = await papelDoApp(request);
    if (papel) {
      const url = request.nextUrl.clone();
      url.pathname = appHome(papel);
      url.search = "";
      return NextResponse.redirect(url);
    }
    return NextResponse.next();
  }
  if (ehApp && isMarketingPath(pathname)) {
    const url = request.nextUrl.clone();
    url.pathname = appHome(await papelDoApp(request));
    url.search = "";
    return NextResponse.redirect(url);
  }
  // Site normal: home e marketing públicos seguem direto (sem consultar o
  // Supabase a cada visita). As internas dos sócios continuam no portão abaixo.
  if (isMarketingPath(pathname) && !isInternalPath(pathname)) return semSessaoVencida(request, NextResponse.next());

  const supaUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supaKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  // ── PÁGINAS INTERNAS DOS SÓCIOS (deck/simulações) ──────────────────────────
  // Gate por lista central (lib/socios/access). PORTA ÚNICA: só o cookie de
  // sócio válido (obtido na tela de desbloqueio digitando o código) libera —
  // SEM exceção para admin. Daniel, Romulo e Danilo passam pela mesma senha.
  // Roda ANTES do resto e não depende do Supabase. Desliga com
  // PAGES_INTERNAS_PRIVADAS=off.
  if (process.env.PAGES_INTERNAS_PRIVADAS !== "off" && isInternalPath(pathname)) {
    const response = NextResponse.next({ request });
    // Sócio abre todas; o código do investidor abre só o /simulacao.
    const allowed = !!(await acessoInterno(pathname, {
      socio: request.cookies.get(SOCIOS_COOKIE)?.value,
      investidor: request.cookies.get(INVESTIDOR_COOKIE)?.value,
    }));

    if (!allowed) {
      const url = request.nextUrl.clone();
      url.pathname = SOCIOS_UNLOCK_PATH;
      url.search = "";
      url.searchParams.set("next", pathname);
      return NextResponse.redirect(url);
    }
    // Reforço: nunca indexar (robots.txt + noindex + este header são camadas).
    response.headers.set("X-Robots-Tag", "noindex, nofollow");
    return response;
  }

  // ── E798: rotas da Conta que só levam a outra tela redirecionam AQUI (antes de desenhar), não no navegador ──
  const contaParaOnde = redirecionamentoDaConta(pathname, request.nextUrl.searchParams, request.cookies.get(COOKIE_TELA)?.value);
  if (contaParaOnde) {
    // Depende do cookie deste aparelho (largura da tela): nunca em cache compartilhado.
    const r = NextResponse.redirect(new URL(contaParaOnde, request.url));
    r.headers.set("Cache-Control", "private, no-store");
    // E979: o cookie da largura pode estar desatualizado (a largura mudou fora do painel). A marca avisa o Perfil de que
    // a página veio daqui; em tela estreita ele corrige o cookie e volta ao menu da Conta. Vale 30 s, só na Conta.
    if (marcaDoRedirecionamentoDaConta(pathname)) r.cookies.set({ name: COOKIE_VEIO_DA_CONTA, value: "1", path: "/dashboard/conta", maxAge: 30, sameSite: "lax" });
    return r;
  }

  // ── DEMAIS ROTAS PRIVADAS (dashboard/admin/pedidos) — exigem Supabase ───────
  if (!supaUrl || !supaKey) return NextResponse.next();

  const destino = destinoAposLogin(pathname, request.nextUrl.search);
  // E793 A1: os cookies renovados vão TAMBÉM no pedido que segue para o layout/páginas (padrão do @supabase/ssr) — a
  // resposta é recriada a cada renovação, com os cabeçalhos atuais do pedido e o x-vn-destino.
  const ponto = cookiesRenovados(request, () => {
    const cabecalhos = new Headers(request.headers);
    cabecalhos.set("x-vn-destino", destino);
    return NextResponse.next({ request: { headers: cabecalhos } });
  });
  // E428: TODA resposta que não é a do `ponto` (redirect ou rewrite) leva os cookies que o getUser() renovou. Sem isso, o
  // navegador ficava com o refresh token antigo (já gasto na renovação) e a próxima renovação derrubava a sessão: a
  // conta caía em /auth depois de um 404 do painel ou de um redirecionamento.
  const comCookies = (r: NextResponse) => {
    ponto.resposta().cookies.getAll().forEach((c) => r.cookies.set(c));
    return r;
  };
  const supabase = createServerClient(supaUrl, supaKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll: (lista) => ponto.setAll(lista),
    },
  });

  // Prefetch (o Next pré-carrega links visíveis): não é navegação de verdade, e
  // cada um custava um getUser no Supabase (~25 por login) — a 1ª tela ficava
  // lenta no celular. Sem cookie de sessão a rota protegida segue barrada
  // abaixo (sem rede, só leitura local); com cookie respondemos vazio e a
  // navegação real, que passa por toda a checagem, busca a página.
  const prefetch = requisicaoPrefetch(request.headers);
  // E1315: a lista única do que é protegido (a mesma do vigia das 24 horas).
  const protegidaPorPrefixo = rotaProtegida(pathname);
  if (prefetch && protegidaPorPrefixo && temCookieSessao(request.cookies.getAll())) {
    return new NextResponse(null, { status: 204 });
  }

  const lidoUsuario = !precisaVerificarUsuario(request.cookies.getAll())
    ? { data: { user: null }, error: null }
    : await supabase.auth.getUser();
  let {
    data: { user },
  } = lidoUsuario;
  const erroDoUsuario = lidoUsuario.error;

  // E1320: a sessão com 24 horas ou mais (âncora: o primeiro fator do amr do token) é, para o servidor, inexistente.
  // Os cookies saem na própria resposta; numa área protegida a pessoa vai à entrada com o destino guardado (o mesmo
  // destino do vigia); numa página pública segue como visitante.
  if (user && sessaoVencida(claimsDoCookie(request.cookies.getAll()), user, Date.now())) {
    // Sem resposta do Auth o signOut não limpa: os cookies da sessão saem à mão, na mesma resposta.
    const { error: erroSaida } = await supabase.auth.signOut({ scope: "local" });
    if (rotaProtegida(pathname)) {
      const alvo = saidaPorTempo({ protegida: true, pathname, search: request.nextUrl.search }).navegar!;
      return limparSeASaidaFalhou(erroSaida, request.cookies.getAll(), comCookies(NextResponse.redirect(new URL(alvo, request.url))));
    }
    limparSeASaidaFalhou(erroSaida, request.cookies.getAll(), ponto.resposta());
    user = null;
  }

  const isAdminRoute = pathname.startsWith("/admin");
  // O módulo Pedido de Moradia exige sessão para LISTAR/responder (o mural expõe
  // pedidos de inquilinos). EXCEÇÃO: /pedidos/novo é público — o inquilino vê o
  // formulário sem logar e só precisa de sessão para PUBLICAR (o server action
  // exige auth.uid() e a RLS é a trava real). E1315: a lista vive em rotaProtegida.
  const isProtected = rotaProtegida(pathname);

  // ORDEM-DUET-2312: o Auth recusou renovar por tempo (o timebox de 24 h) — é a sessão vencida, não a falta de sessão:
  // a entrada com o aviso das 24 h e o destino guardado. Os cookies que o cliente do servidor apagou vão na resposta.
  if (isProtected && !user && recusaPorTempoNoAuth(erroDoUsuario)) {
    const alvo = saidaPorTempo({ protegida: true, pathname, search: request.nextUrl.search }).navegar!;
    return comCookies(NextResponse.redirect(new URL(alvo, request.url)));
  }

  // Sem sessão em rota protegida → login (guardando o destino pretendido).
  if (isProtected && !user) {
    const redirectUrl = request.nextUrl.clone();
    redirectUrl.pathname = "/auth";
    redirectUrl.search = "";
    redirectUrl.searchParams.set("redirect", destinoAposLogin(pathname, request.nextUrl.search));
    // Prompt 49: anunciar é momento de valor — a entrada diz por que pede a conta.
    if (pathname.startsWith("/dashboard/imoveis/novo") || pathname.startsWith("/qualificar")) redirectUrl.searchParams.set("motivo", "anunciar");
    return comCookies(NextResponse.redirect(redirectUrl));
  }

  // E1391 D4: com sessão, o pedido novo (e a edição) abre na casca do painel, não na pública.
  const pedidoNoPainel = pedidoNovoNoPainel(pathname, request.nextUrl.search, !!user);
  if (pedidoNoPainel) return comCookies(NextResponse.redirect(new URL(pedidoNoPainel, request.url)));

  // E1003: seção da Conta que não existe responde o 404 do resto do site (o mesmo padrão do 404 do admin, abaixo). Antes
  // respondia 200 com a tela "não encontrada": a página só descobria depois de a resposta ter começado. Só para quem
  // está logado e depois do portão acima: sem sessão, o caminho continua sendo o login.
  if (user && secaoDaContaInexistente(pathname)) {
    const naoEncontrada = request.nextUrl.clone();
    naoEncontrada.pathname = "/nao-encontrada-conta";
    naoEncontrada.search = "";
    return comCookies(NextResponse.rewrite(naoEncontrada, { status: 404 }));
  }

  // Admin parado há mais de 30 min: encerra a sessão e pede login de novo.
  if (isAdminRoute && user) {
    const agora = Date.now();
    const ultimoLogin = Date.parse(user.last_sign_in_at ?? "") || 0;
    if (
      sessaoAdminOciosa(
        request.cookies.get(COOKIE_ADMIN_ATIVO)?.value,
        agora,
        LIMITE_OCIOSO_ADMIN_MS,
        ultimoLogin,
      )
    ) {
      // scope local: encerra só este navegador, sem derrubar os outros aparelhos.
      await supabase.auth.signOut({ scope: "local" });
      const loginUrl = request.nextUrl.clone();
      loginUrl.pathname = "/auth";
      loginUrl.search = "";
      loginUrl.searchParams.set("redirect", destinoAposLogin(pathname, request.nextUrl.search));
      // signOut escreveu a limpeza dos cookies de sessão na resposta do `ponto`: repassa.
      const resposta = comCookies(NextResponse.redirect(loginUrl));
      resposta.cookies.delete(COOKIE_ADMIN_ATIVO);
      return resposta;
    }
    ponto.resposta().cookies.set(COOKIE_ADMIN_ATIVO, String(agora), {
      httpOnly: true,
      secure: true,
      sameSite: "lax",
      path: "/",
    });
  }

  // Área de admin exige papel admin (fonte confiável: tabela `profiles`).
  if (isAdminRoute && user) {
    const { data: profile } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .single();
    if (profile?.role !== "admin") {
      // Não-admin: 404 (a área de admin não revela que existe).
      const notFoundUrl = request.nextUrl.clone();
      notFoundUrl.pathname = "/nao-encontrado-admin";
      notFoundUrl.search = "";
      return comCookies(NextResponse.rewrite(notFoundUrl, { status: 404 }));
    }

    // Verificação em duas etapas obrigatória (ordem f7817f00): admin precisa de AAL2.
    // Sem fator → tela de ativação; com fator e sessão só com senha → tela do código.
    // O destino volta COMPLETO (pathname+search).
    if (mfaAdminObrigatoria() && !rotaLivreDeAal2(pathname)) {
      const { data: aal, error: aalErro } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
      const portao = aalErro ? "verificar" : decidirPortaoMfa(aal?.currentLevel, aal?.nextLevel);
      if (portao !== "liberar") {
        const destino = destinoAposLogin(pathname, request.nextUrl.search);
        const alvo = request.nextUrl.clone();
        const [caminho, consulta] = (portao === "verificar" ? urlVerificarCodigo(destino) : urlAtivar2fa(destino)).split("?");
        alvo.pathname = caminho;
        alvo.search = consulta ? `?${consulta}` : "";
        return comCookies(NextResponse.redirect(alvo));
      }
    }
  }

  // Leitor de QA (QA-CAIXA-B): /dashboard/qa só para conta de teste com qa_leitor. E199 (opção b): o admin vai para a
  // aba "E-mails" de /admin/dados-de-teste (lá valem o papel e o 2FA dele); as demais contas recebem 404 DE VERDADE.
  // A página confere de novo e a RLS é a trava real da leitura.
  if (user && rotaLeitorQa(pathname)) {
    const { data: perfilQa } = await supabase.from("profiles").select("qa_leitor, is_teste, role").eq("id", user.id).maybeSingle();
    const destino = destinoLeitorQa(perfilQa);
    // E354: a conta de teste sem qa_leitor vai para a caixa dela (Conta → Ajuda), como o admin vai para a dele.
    if (destino.tipo === "admin" || destino.tipo === "propria") {
      const [semAncora, ancora] = destino.href.split("#");
      const [caminho, consulta] = semAncora.split("?");
      const alvo = request.nextUrl.clone();
      alvo.pathname = caminho;
      alvo.search = consulta ? `?${consulta}` : "";
      alvo.hash = ancora ? `#${ancora}` : "";
      return comCookies(NextResponse.redirect(alvo));
    }
    if (destino.tipo === "nao_encontrado") {
      const naoEncontrado = request.nextUrl.clone();
      naoEncontrado.pathname = "/nao-encontrado-admin";
      naoEncontrado.search = "";
      return comCookies(NextResponse.rewrite(naoEncontrado, { status: 404 }));
    }
  }

  // Detalhe do contrato (dono e inquilino): id inexistente ou de outra pessoa = 404 DE VERDADE.
  // Na página o notFound() sairia 200 (o loading.tsx do painel faz streaming). A leitura vai pelo RLS.
  const rotaContrato = user ? rotaDetalheContrato(pathname) : null;
  if (rotaContrato) {
    let existe = false;
    if (rotaContrato.tipo === "id") {
      const { data } = await supabase.from("contratos").select("id").eq("id", rotaContrato.id).maybeSingle();
      existe = !!data;
    }
    if (!existe) {
      const naoEncontrado = request.nextUrl.clone();
      naoEncontrado.pathname = "/nao-encontrado-admin";
      naoEncontrado.search = "";
      return comCookies(NextResponse.rewrite(naoEncontrado, { status: 404 }));
    }
  }

  return ponto.resposta();
}

export const config = {
  // Inclui os caminhos "nus" (/dashboard, /admin) além dos subcaminhos — em
  // alguns matchers "/dashboard/:path*" não casa o /dashboard exato, deixando a
  // rota raiz passar sem o guard (era o sintoma do QA: /dashboard sem login).
  // As entradas de páginas internas espelham lib/socios/access.INTERNAL_PAGES —
  // ao adicionar uma página interna, atualize a lista LÁ e adicione aqui.
  matcher: [
    // Modo app: home e páginas de marketing (redirecionam DENTRO do app).
    "/",
    "/app/boas-vindas",
    "/home",
    "/como-funciona",
    "/para-proprietarios",
    "/precos",
    "/planos",
    "/empresas",
    "/acesso-socios",
    "/cidades/:path*",
    "/simulador",
    "/dashboard",
    "/dashboard/:path*",
    "/qualificar",
    "/pedidos",
    "/pedidos/:path*",
    // E727: /parceiros lê a sessão no servidor (o "Continuar" do formulário de parceria). Sem passar pelo proxy, o token
    // vencido não era renovado ali e a pessoa logada era tratada como visitante (mandada a /auth, com novo código).
    "/parceiros",
    "/parceiros/:path*",
    "/admin",
    "/admin/:path*",
    // Páginas internas (deck dos sócios) — gate admin OU cookie de sócio.
    "/simulacao",
    "/simulacao/:path*",
    "/roi",
    "/roi/:path*",
    "/modelodenegocio",
    "/modelodenegocio/:path*",
    "/tributario",
    "/tributario/:path*",
  ],
};
