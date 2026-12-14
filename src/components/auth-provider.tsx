"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { terminarSessaoPorTempo } from "@/lib/sessao/terminar-sessao";
import { estadoDoPapelGravado, papelGravadoEfetivo } from "@/lib/papel/papel-ativo";
import { useAuthStore } from "@/lib/store";
import type { UserRole } from "@/lib/types";
import { lerPendente } from "@/lib/modo-pendente";
import { modoAnotadoDoServidor, trocaDaPessoaNoMeio } from "@/lib/papel/modo-do-servidor";
import { rotaProtegida } from "@/lib/auth/rota-protegida";
import { marcarSessaoVencida, relogioDoNavegadorVencido, saidaPorTempo } from "@/lib/auth/sessao-vencida";
import { usuarioDaSessaoBase, usuarioDoPerfil, type BaseSessao } from "@/lib/auth/usuario-do-perfil";
import { registrarEntrada } from "@/lib/data/aparelho-novo-actions";
import { CHAVE_ENTRADA_REGISTADA, entradaPorRegistar, sessaoIdNoNavegador } from "@/lib/seguranca/entrada-uma-vez";

/**
 * E1315 — a saída pelas 24 horas, igual em qualquer aba: a sessão termina SEMPRE; depois a regra única
 * (saidaPorTempo + rotaProtegida) decide entre ir à entrada com o destino guardado ou atualizar a página.
 * E1319 — termina DE FACTO: espera-se pela saída local (cookie fora, sem rede; a revogação no servidor vai sem
 * bloquear) e só depois a store, a marca e a página. Se a limpeza local falhar, nada segue como se tivesse saído:
 * a store fica e o relógio tenta outra vez no minuto seguinte. Uma saída de cada vez: a própria limpeza dispara o
 * SIGNED_OUT nesta aba.
 */
let saindo = false;
async function sairPorTempo(routerRef: { current: { refresh(): void } }) {
  if (saindo || typeof window === "undefined") return;
  saindo = true;
  try {
    const { pathname, search } = window.location;
    const saida = saidaPorTempo({ protegida: rotaProtegida(pathname), pathname, search });
    const supabase = createClient();
    if (supabase) await terminarSessaoPorTempo(supabase.auth);
    useAuthStore.getState().signOut();
    if (saida.marcar) marcarSessaoVencida();
    if (saida.navegar) window.location.href = saida.navegar;
    else if (saida.atualizar) routerRef.current.refresh();
  } finally {
    saindo = false;
  }
}

/**
 * Sincroniza a sessão do Supabase com o estado global (Zustand).
 * Em modo demonstração (sem Supabase), não faz nada e o login local persiste.
 */
/** E518: novas tentativas de ler o perfil quando o Supabase devolve erro (sem isso, o isTeste ficava indefinido). */
const TENTATIVAS_PERFIL = 2;
const ESPERA_TENTATIVA_MS = 3000;

export function AuthProvider({ children }: { children: React.ReactNode }) {
  // E1315: a página pública atualiza-se (sem navegação) quando a sessão vence; o ref evita reabrir os efeitos.
  const router = useRouter();
  const routerRef = useRef(router);
  useEffect(() => {
    routerRef.current = router;
  }, [router]);
  const setUser = useAuthStore((s) => s.setUser);
  const setAuthChecked = useAuthStore((s) => s.setAuthChecked);
  const setActiveMode = useAuthStore((s) => s.setActiveMode);

  useEffect(() => {
    const supabase = createClient();
    // Sem Supabase (modo demo/preview): a sessão local já é a verdade — marca
    // conferido para o AuthGuard não ficar esperando.
    if (!supabase) {
      setAuthChecked(true);
      return;
    }

    // Perfil lido UMA vez por usuário nesta carga de página. Antes, cada evento
    // de auth (getSession, INITIAL_SESSION, TOKEN_REFRESHED…) relia o perfil,
    // reescrevia o usuário e REAPLICAVA o modo salvo — se o clique no seletor
    // acontecia antes da última leitura voltar, ela desfazia a troca ("só
    // funciona no segundo clique") e a casca re-renderizava várias vezes.
    const perfilLido = new Set<string>();

    // E518: o anúncio de teste espera o isTeste para liberar "Pedir para morar". Sem a linha do perfil, ou sem leitura
    // depois das tentativas, ele resolve como false (visitante, com a faixa que explica) — nunca "carregando" para sempre.
    function resolverIsTeste(id: string) {
      const agora = useAuthStore.getState().user;
      if (agora && agora.id === id && agora.isTeste === undefined) setUser({ ...agora, isTeste: false });
    }

    async function hydrate(
      session: import("@supabase/supabase-js").Session | null,
      forcarPerfil = false,
      tentativa = 0
    ): Promise<void> {
      if (!session?.user) {
        setUser(null);
        return;
      }
      const u = session.user;
      const metaName = (u.user_metadata?.full_name as string | undefined) || undefined;
      const metaRole = (u.user_metadata?.role as UserRole) ?? "tenant";
      // E793: o mesmo mapeamento do servidor (usuarioDaSessaoServidor) — fonte única em lib/auth/usuario-do-perfil.
      const base: BaseSessao = { id: u.id, email: u.email, metaName, metaRole };
      const atual = useAuthStore.getState().user;

      // Loga IMEDIATAMENTE a partir da sessão — o login NUNCA fica preso na
      // consulta a `profiles`. Só quando ainda não há este usuário no estado:
      // não rebaixa um usuário já completo (papel/plano do perfil) para o da sessão.
      if (!atual || atual.id !== u.id) {
        setUser(usuarioDaSessaoBase(base));
      }

      if (perfilLido.has(u.id) && !forcarPerfil) return;
      perfilLido.add(u.id);

      // Modo no INÍCIO da leitura: se o usuário trocar de modo enquanto o
      // perfil carrega, a escolha dele vence o valor salvo.
      const modoAntes = useAuthStore.getState().activeMode;

      // Enriquece com o perfil (fonte CONFIÁVEL de nome/papel para a UI) sem
      // travar o login; a autorização de admin é validada no servidor (proxy).
      try {
        const { data: profile, error: erroPerfil } = await supabase!
          .from("profiles")
          .select("full_name, role, preferred_mode, papel_ativo, is_teste")
          .eq("id", u.id)
          .maybeSingle();
        // E518: o Supabase DEVOLVE o erro (não lança). Antes, o perfil ficava "lido" sem dado e o isTeste, indefinido
        // para sempre — no anúncio de teste, "Pedir para morar" nunca liberava. Agora tenta de novo e, no fim, resolve.
        if (erroPerfil) {
          perfilLido.delete(u.id);
          if (tentativa < TENTATIVAS_PERFIL) setTimeout(() => void hydrate(session, true, tentativa + 1), ESPERA_TENTATIVA_MS);
          else resolverIsTeste(u.id);
          return;
        }
        if (!profile) resolverIsTeste(u.id);
        // Com qualquer perfil lido: o isTeste (anúncio de teste) precisa chegar mesmo sem nome/papel no perfil.
        if (profile) {
          const agora = useAuthStore.getState().user;
          setUser({ ...(agora && agora.id === u.id ? agora : {}), ...usuarioDoPerfil(base, profile) });
        }
        // Modo ativo é PREFERÊNCIA DE PERFIL (B1): o servidor é a autoridade no
        // login — salvo se o usuário já trocou de modo durante a leitura.
        // Também vence uma troca recente que o servidor ainda não confirmou
        // (bug 6 da L2) — o ModeInitializer já a aplicou e está regravando.
        const pm = (profile as { preferred_mode?: string } | null)?.preferred_mode;
        const pendente = lerPendente(typeof window === "undefined" ? null : window.localStorage);
        // E1026: a mudança de modo que o ModeInitializer faz no meio da leitura (null → o do servidor, na chegada do login)
        // não é troca da pessoa; contá-la como troca descartava o papel lido.
        const semTrocaNoMeio = !trocaDaPessoaNoMeio({ pendente: !!pendente, modoAntes, modoAgora: useAuthStore.getState().activeMode, modoDoServidor: modoAnotadoDoServidor() });
        if ((pm === "owner" || pm === "tenant") && semTrocaNoMeio) {
          setActiveMode(pm);
        }
        // PAPEL-B: o papel ativo gravado (fonte única) vence o modo derivado — inclusive "Parceiro", que não tem modo.
        const gravadoBruto = (profile as { papel_ativo?: string | null } | null)?.papel_ativo;
        // E668: "parceiro" só vale se foi escolhido (carimbo). Leitura à parte e tolerante: se a coluna ainda não existe (migração
        // atrasada) ou a leitura falha, vale o comportamento de antes — o login nunca depende da coluna nova.
        let escolhidoEm: string | null = gravadoBruto === "parceiro" ? "?" : null;
        if (gravadoBruto === "parceiro") {
          const { data: esc, error: erroEsc } = await supabase!.from("profiles").select("papel_ativo_escolhido_em").eq("id", u.id).maybeSingle();
          if (!erroEsc) escolhidoEm = (esc as { papel_ativo_escolhido_em?: string | null } | null)?.papel_ativo_escolhido_em ?? null;
        }
        const gravado = papelGravadoEfetivo(gravadoBruto, escolhidoEm);
        if (gravado && semTrocaNoMeio) {
          const atualModo = useAuthStore.getState().activeMode;
          const e = estadoDoPapelGravado(gravado, atualModo === "owner" ? "owner" : "tenant");
          // Parceiro mantém o modo de baixo como estava (o painel morador/proprietário volta igual ao trocar).
          useAuthStore.setState(e.parceiro ? { parceiroAtivo: true } : { activeMode: e.modo, parceiroAtivo: false });
        }
        // E668: "parceiro" antigo, sem escolha, não vale — e limpa o "parceiro ativo" que o aparelho tenha guardado.
        else if (gravadoBruto === "parceiro" && semTrocaNoMeio) useAuthStore.setState({ parceiroAtivo: false });
        // E1026: perfil lido E aplicado — daqui em diante o papel que o navegador guarda é o que vale (até lá, a casca usa o
        // do servidor). Leitura descartada por troca da pessoa no meio não conta: o que foi lido não entrou no store.
        if (semTrocaNoMeio && useAuthStore.getState().user?.id === u.id) useAuthStore.setState({ papelConhecido: true });
      } catch {
        perfilLido.delete(u.id); // tenta de novo no próximo evento — e, sem evento, pela nova tentativa (E518)
        if (tentativa < TENTATIVAS_PERFIL) setTimeout(() => void hydrate(session, true, tentativa + 1), ESPERA_TENTATIVA_MS);
        else resolverIsTeste(u.id);
      }
    }

    // Conferência inicial: getSession lê o cookie/sessão vigente. Só aqui
    // decidimos "logado ou não" — e marcamos `authChecked` para liberar o guard.
    supabase.auth.getSession().then(async ({ data }) => {
      let sessao = data.session;
      // E674: "sem sessão" aqui pode ser instantâneo (renovação do token em curso, duas abas). hydrate(null) apagaria o
      // usuário e o AuthGuard mandaria para /auth uma carga direta com sessão viva. Confere uma vez no servidor (getUser)
      // e relê a sessão antes de declarar deslogado; falha de rede não derruba a carga.
      if (!sessao) {
        try {
          const { data: conferido } = await supabase.auth.getUser();
          if (conferido.user) sessao = (await supabase.auth.getSession()).data.session;
        } catch {
          /* segue como sem sessão */
        }
      }
      hydrate(sessao);
      setAuthChecked(true);
    });

    // Eventos de auth: NÃO deslogamos em eventos transitórios sem sessão (o
    // Supabase dispara INITIAL_SESSION com session=null antes de a sessão real
    // chegar — era o que causava o "pisca deslogado"). Só o SIGNED_OUT limpa.
    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_OUT") {
        // E1315: a saída que chega de outra aba por causa das 24h — esta aba aplica a mesma regra à sua página.
        const s = useAuthStore.getState();
        if (s.user && relogioDoNavegadorVencido(s.sessionStartedAt, Date.now())) {
          void sairPorTempo(routerRef);
          return;
        }
        setUser(null);
        return;
      }
      // Sessão NOVA (login, link de recuperação/confirmação): reinicia o relógio
      // de 24h. Sem isso, um carimbo antigo no navegador fazia a sessão recém-
      // criada ser tratada como "vencida" e o site deslogava na hora.
      if (event === "SIGNED_IN" || event === "PASSWORD_RECOVERY") {
        useAuthStore.getState().startSession();
      }
      // Segurança F2c: cada login registra o aparelho; num aparelho novo, o servidor alerta (e-mail + Conta › Segurança).
      // Cura do lab-critico do #4714: o SIGNED_IN também chega quando a sessão guardada é RESTAURADA (cada carga de página,
      // cada volta à aba); regista uma vez por sessão neste navegador, nunca em cada página (entrada-uma-vez.ts).
      if (event === "SIGNED_IN") {
        const sid = sessaoIdNoNavegador(session?.access_token);
        let ultima: string | null = null;
        try {
          ultima = localStorage.getItem(CHAVE_ENTRADA_REGISTADA);
        } catch {
          ultima = null;
        }
        if (entradaPorRegistar(sid, ultima)) {
          if (sid) {
            try {
              localStorage.setItem(CHAVE_ENTRADA_REGISTADA, sid);
            } catch {
              // Sem localStorage (modo privado restrito): segue e regista, como antes.
            }
          }
          void registrarEntrada().catch(() => undefined);
        }
      }
      // Link de recuperação que caiu fora de /auth/reset (ex.: redirecionamento
      // não autorizado no Supabase → home): leva para a tela de nova senha.
      if (
        event === "PASSWORD_RECOVERY" &&
        typeof window !== "undefined" &&
        !window.location.pathname.startsWith("/auth/reset")
      ) {
        window.location.href = "/auth/reset";
        return;
      }
      // Login novo ou perfil alterado: relê o perfil. Demais eventos (sessão
      // inicial, renovação do token) não precisam ler de novo.
      if (session) hydrate(session, event === "SIGNED_IN" || event === "USER_UPDATED");
    });
    return () => sub.subscription.unsubscribe();
  }, [setUser, setAuthChecked, setActiveMode]);

  // ── Expiração da sessão em 24h ───────────────────────────────────────────────
  // Roda em toda página (AuthProvider está no layout raiz). Ao logar, marca-se
  // `sessionStartedAt`; passadas 24h, desloga (Supabase + store) — E1315: na área protegida leva ao login com o
  // destino guardado; na página pública a pessoa fica onde está, já como visitante.
  // Sessões antigas (sem carimbo) ganham o relógio a partir de agora.
  useEffect(() => {
    function verificar() {
      const s = useAuthStore.getState();
      if (!s.user) return;
      if (!s.sessionStartedAt) {
        s.startSession(); // inicializa o relógio de sessões pré-existentes
        return;
      }
      if (relogioDoNavegadorVencido(s.sessionStartedAt, Date.now())) void sairPorTempo(routerRef);
    }
    verificar();
    const id = setInterval(verificar, 60_000); // checa a cada minuto
    return () => clearInterval(id);
  }, []);

  return <>{children}</>;
}
