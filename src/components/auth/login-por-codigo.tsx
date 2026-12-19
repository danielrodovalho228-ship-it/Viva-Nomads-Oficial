"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { ArrowLeft, CheckCircle2, Loader2, Mail } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CampoCodigo } from "@/components/auth/campo-codigo";
import { PRIMARIO_PORTA, classeFotoCelular } from "@/lib/auth/porta-visual";
import type { ProvedorSocial } from "@/lib/auth/provedores-sociais";
import type { User } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/client";
import { isValidEmail } from "@/lib/auth-errors";
import { ATRIBUTOS_EMAIL } from "@/lib/login-celular";
import { useCaptcha } from "@/components/seguranca/captcha";
import { MSG_CAPTCHA_PENDENTE, podeEnviar } from "@/lib/seguranca/captcha";
import {
  TAMANHO_CODIGO,
  TITULO_CODIGO_NAO_CHEGA,
  codigoCompleto,
  contaNova,
  passosCodigoNaoChega,
  segundosParaReenviar,
  tentativasRestantes,
} from "@/lib/seguranca/codigo-acesso";
import { HREF_FALE_COM_A_VIVA } from "@/lib/ajuda/rotas";
import { CHAVE_ENTROU, INTERVALO_CONFERE_SESSAO_MS, mesmaConta } from "@/lib/auth/sessao-entre-abas";
import {
  MSG_CODIGO_MAIS_NOVO_NOUTRA_ABA,
  MSG_NOVO_CODIGO_ENVIADO,
  MSG_SO_VALE_O_ULTIMO,
  mensagemDaRecusa,
  textoEsperaReenvio,
} from "@/lib/auth/tela-codigo";
import { ambienteDoNavegador, anunciarEnvio, envioMaisNovo, escutarEnvios, esquecerEnvio } from "@/lib/auth/codigo-entre-abas";
import { registrarEntrada } from "@/lib/data/aparelho-novo-actions";

/**
 * Entrada única do Viva Nomads (Prompt 49): um campo de e-mail e "Continuar". O código (TAMANHO_CODIGO dígitos) sai por
 * /api/auth/codigo (limite de envios no servidor; entra E cria conta, sem senha) e é conferido aqui com verifyOtp.
 * Vale TEXTO_VALIDADE_CODIGO (a constante única da tela, dos e-mails e do Supabase). "Reenviar código" só por toque,
 * depois de 60 s; 5 códigos errados travam a tela até pedir um novo. A mesma tela aparece com ou sem conta: nunca
 * revela se o e-mail existe.
 *
 * E1309 — a tela nunca envia um código por iniciativa própria: só "Continuar" e "Reenviar" pedem código. "Entrar"
 * confere sempre no servidor; o relógio da aba só escolhe a frase de uma recusa. As abas do mesmo navegador anunciam
 * cada envio (codigo-entre-abas): uma aba antiga que vê um código mais novo para o mesmo e-mail avisa.
 *
 * 49-C1 — sem tela órfã: enquanto pede o código, a tela escuta a sessão (onAuthStateChange, o evento de
 * armazenamento entre abas, a volta à aba e uma conferência local a cada poucos segundos). Se a pessoa já entrou por
 * outra aba ou por um link antigo, a tela diz "Você já entrou. Continuando…" e segue sozinha para o destino.
 */
export function LoginPorCodigo({
  email,
  onEmail,
  onVoltar,
  onEntrou,
  indicacao,
  motivo,
  sociais,
  foto,
  sociaisDesenhados = [],
}: {
  email: string;
  onEmail: (v: string) => void;
  /** Só quando a tela foi aberta a partir de outra (ex.: "Entrar com senha" → código). */
  onVoltar?: () => void;
  /** Sessão criada: a página guarda o usuário e navega (conta nova passa pela tela de intenção). */
  onEntrou: (u: { id: string; email: string; nome?: string; papel?: string; novo: boolean }) => void;
  /** Código de indicação do link ?ref= (vai para a conta nova). */
  indicacao?: string;
  /** Por que a conta é pedida agora (momento de valor), ex.: "Para enviar seu pedido, entre com seu e-mail". */
  motivo?: string | null;
  /**
   * E1311 (matriz V1): o bloco do login social (Google → Apple → "ou"), desenhado entre o título e o e-mail, só no
   * passo do e-mail. A página monta-o (ela sabe as flags e o aplicativo).
   */
  sociais?: ReactNode;
  /** E1311: a foto da sala do acervo; no telemóvel, um cartão arredondado só no passo do e-mail (no computador, a metade). */
  foto?: ReactNode;
  /** E1314 (ORDEM-DUET-1833): os botões sociais de facto desenhados (a lista do BlocoSocial) — a foto conta com eles. */
  sociaisDesenhados?: readonly ProvedorSocial[];
}) {
  const captcha = useCaptcha();
  const [enviadoEm, setEnviadoEm] = useState<number | null>(null);
  const [codigo, setCodigo] = useState("");
  const [erradas, setErradas] = useState(0);
  const [espera, setEspera] = useState(0);
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  /** E1309: outra aba deste navegador pediu um código mais novo para o mesmo e-mail. */
  const [maisNovo, setMaisNovo] = useState(false);
  /** Segurança F3a: o bloco "O código não chegou?" aberto (só por toque). */
  const [naoChegou, setNaoChegou] = useState(false);
  const ocupado = useRef(false);
  /** Identifica esta aba nos anúncios de envio (o canal e o armazenamento são partilhados entre abas). */
  const aba = useRef<string>("");
  /** Criado na primeira vez que é preciso (num efeito ou num toque), nunca durante a renderização. */
  function idDaAba(): string {
    if (!aba.current) aba.current = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
    return aba.current;
  }
  const [jaEntrou, setJaEntrou] = useState(false);
  /** Já seguiu para o destino (pelo código desta aba ou pela sessão vinda de outra): nunca segue duas vezes. */
  const seguiu = useRef(false);

  function seguirCom(u: User) {
    if (seguiu.current) return;
    seguiu.current = true;
    // ORDEM-1753: entrou — o e-mail do último envio não fica no armazenamento.
    esquecerEnvio(ambienteDoNavegador());
    try {
      localStorage.setItem(CHAVE_ENTROU, String(Date.now()));
    } catch {
      /* armazenamento bloqueado: as outras abas ainda conferem a sessão sozinhas */
    }
    onEntrou({
      id: u.id,
      email: u.email ?? "",
      nome: u.user_metadata?.full_name as string | undefined,
      papel: u.user_metadata?.role as string | undefined,
      novo: contaNova(u.created_at, Date.now()),
    });
  }

  // 49-C1: sem tela órfã. Enquanto espera o código, confere se a sessão já existe (entrou por outra aba ou por um
  // link antigo). Nunca pede código novo sozinho: só sai da tela.
  useEffect(() => {
    if (enviadoEm == null) return;
    const supabase = createClient();
    if (!supabase) return;
    let vivo = true;
    const conferir = async () => {
      // O próprio "Entrar" desta aba está conferindo o código: ele mesmo segue.
      if (!vivo || seguiu.current || ocupado.current) return;
      const { data } = await supabase.auth.getSession().catch(() => ({ data: { session: null } }));
      const u = data.session?.user;
      if (!vivo || !u || !mesmaConta(u.email, email) || seguiu.current || ocupado.current) return;
      setJaEntrou(true);
      seguirCom(u);
    };
    const { data: escuta } = supabase.auth.onAuthStateChange((evento) => {
      if (evento === "SIGNED_IN" || evento === "TOKEN_REFRESHED" || evento === "INITIAL_SESSION") void conferir();
    });
    const aoArmazenar = (e: StorageEvent) => {
      if (e.key === CHAVE_ENTROU) void conferir();
    };
    const aoVoltar = () => {
      if (document.visibilityState === "visible") void conferir();
    };
    window.addEventListener("storage", aoArmazenar);
    window.addEventListener("focus", aoVoltar);
    document.addEventListener("visibilitychange", aoVoltar);
    const t = setInterval(() => void conferir(), INTERVALO_CONFERE_SESSAO_MS);
    void conferir();
    return () => {
      vivo = false;
      escuta.subscription.unsubscribe();
      window.removeEventListener("storage", aoArmazenar);
      window.removeEventListener("focus", aoVoltar);
      document.removeEventListener("visibilitychange", aoVoltar);
      clearInterval(t);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- escuta por envio; o e-mail não muda com o código aberto
  }, [enviadoEm]);

  // E1309: aviso entre abas. Só escuta; nunca envia.
  useEffect(() => {
    if (enviadoEm == null) return;
    return escutarEnvios((visto) => {
      if (envioMaisNovo(visto, { aba: idDaAba(), email, enviadoEm })) setMaisNovo(true);
    }, ambienteDoNavegador());
    // eslint-disable-next-line react-hooks/exhaustive-deps -- escuta por envio; o e-mail não muda com o código aberto
  }, [enviadoEm]);

  useEffect(() => {
    if (enviadoEm == null) return;
    const atualiza = () => setEspera(segundosParaReenviar(enviadoEm, Date.now()));
    atualiza();
    const t = setInterval(atualiza, 1000);
    return () => clearInterval(t);
  }, [enviadoEm]);

  /** Pede o código ao servidor. Devolve true se saiu (ou se a resposta neutra disse que saiu). */
  async function enviar(): Promise<boolean> {
    const resp = await fetch("/api/auth/codigo", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: email.trim(), captchaToken: captcha.token, indicacao: indicacao || undefined }),
    });
    const r = (await resp.json().catch(() => ({}))) as { ok?: boolean; error?: string };
    if (!resp.ok || !r.ok) {
      setErro(r.error || "Não foi possível enviar o código agora. Tente novamente em instantes.");
      return false;
    }
    const agora = Date.now();
    setCodigo("");
    setErradas(0);
    setMaisNovo(false);
    setEnviadoEm(agora);
    anunciarEnvio({ em: agora, email: email.trim().toLowerCase(), aba: idDaAba() }, ambienteDoNavegador());
    return true;
  }

  async function pedirCodigo(e?: React.FormEvent) {
    e?.preventDefault();
    if (ocupado.current) return;
    setErro(null);
    setAviso(null);
    if (!isValidEmail(email.trim())) {
      setErro("Digite um e-mail válido para receber o código.");
      return;
    }
    if (!podeEnviar(captcha.ligado, captcha.token)) {
      setErro(MSG_CAPTCHA_PENDENTE);
      return;
    }
    const reenvio = enviadoEm != null;
    ocupado.current = true;
    setCarregando(true);
    try {
      if ((await enviar()) && reenvio) setAviso(MSG_NOVO_CODIGO_ENVIADO);
    } catch {
      setErro("Não foi possível enviar o código agora. Tente novamente em instantes.");
    } finally {
      ocupado.current = false;
      setCarregando(false);
      captcha.reset();
    }
  }

  async function conferir(e: React.FormEvent) {
    e.preventDefault();
    if (ocupado.current) return;
    setErro(null);
    setAviso(null);
    if (!codigoCompleto(codigo)) {
      setErro(`Digite os ${TAMANHO_CODIGO} dígitos do código.`);
      return;
    }
    if (tentativasRestantes(erradas) === 0) {
      setErro("Muitas tentativas erradas. Peça um novo código.");
      return;
    }
    // E1309: "Entrar" confere sempre no servidor. O relógio da aba nunca bloqueia nem pede código.
    const supabase = createClient();
    if (!supabase) {
      setErro("Entrar por código não está disponível neste ambiente.");
      return;
    }
    ocupado.current = true;
    setCarregando(true);
    try {
      const { data, error } = await supabase.auth.verifyOtp({ email: email.trim(), token: codigo, type: "email" });
      if (error || !data.user) {
        setErradas((n) => n + 1);
        setErro(mensagemDaRecusa(error?.message || "invalid", { enviadoEm, agora: Date.now(), maisNovoNoutraAba: maisNovo }));
        return;
      }
      // Segurança F2c (remordida da Pista 3): o registo do aparelho termina antes de navegar (a navegação cancelava o
      // pedido disparado no SIGNED_IN). No máximo 3 s: a entrada nunca espera mais do que isso.
      await Promise.race([registrarEntrada().catch(() => undefined), new Promise((fim) => setTimeout(fim, 3_000))]);
      seguirCom(data.user);
    } catch {
      setErro("Não foi possível entrar com o código agora. Tente novamente em instantes.");
    } finally {
      ocupado.current = false;
      setCarregando(false);
    }
  }

  const enviado = enviadoEm != null;
  if (jaEntrou)
    return (
      <div data-testid="login-por-codigo" data-estado="ja-entrou">
        <p role="status" className="mt-6 flex items-center gap-2 text-sm text-ink" data-testid="ja-entrou">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-forest" aria-hidden /> Você já entrou. Continuando…
        </p>
      </div>
    );
  return (
    <div data-testid="login-por-codigo">
      {onVoltar && (
        <button type="button" onClick={onVoltar} className="inline-flex min-h-11 items-center gap-2 text-sm font-medium text-forest hover:text-blue-700">
          <ArrowLeft className="h-4 w-4" /> Voltar
        </button>
      )}
      {foto && !enviado && (
        <div className={classeFotoCelular(sociaisDesenhados)} data-testid="porta-foto-celular">
          {foto}
        </div>
      )}
      <h1 className="mt-2 font-title text-2xl font-semibold text-ink first:mt-0 lg:mt-6 lg:first:mt-6">{enviado ? "Digite o código" : "Entre ou crie sua conta"}</h1>
      {motivo && !enviado && (
        <p className="mt-2 text-sm font-medium text-ink" data-testid="entrada-motivo">
          {motivo}
        </p>
      )}
      {enviado && <p className="mt-2 text-sm text-muted">{`Enviamos um código de ${TAMANHO_CODIGO} dígitos para ${email.trim()}.`}</p>}

      {!enviado ? (
        <>
        {sociais}
        <form onSubmit={pedirCodigo} method="post" className="mt-2 space-y-2 lg:mt-6 lg:space-y-4">
          <div>
            <label htmlFor="entrada-email" className="mb-1 block text-sm font-medium text-ink lg:mb-2" data-testid="rotulo-email">
              E-mail
            </label>
            <div className="flex items-center gap-3 rounded-xl border border-sage-200 bg-white px-4 py-3 focus-within:border-sage">
              <Mail className="h-4 w-4 shrink-0 text-muted" aria-hidden />
              <input
                type="email"
                name="email"
                autoComplete="email"
                required
                id="entrada-email"
                placeholder="E-mail"
                {...ATRIBUTOS_EMAIL}
                value={email}
                onChange={(e) => onEmail(e.target.value)}
                className="min-w-0 flex-1 bg-transparent text-sm text-ink outline-none"
              />
            </div>
          </div>
          {erro && (
            <p role="alert" data-testid="auth-erro" className="text-sm text-red-600">
              {erro}
            </p>
          )}
          {captcha.widget}
          <Button type="submit" className={`w-full rounded-full ${PRIMARIO_PORTA}`} data-testid="entrada-continuar" aria-busy={carregando} disabled={carregando || !podeEnviar(captcha.ligado, captcha.token)}>
            {carregando && <Loader2 className="h-4 w-4 motion-safe:animate-spin" />}
            Continuar
          </Button>
          <p className="text-sm text-muted" data-testid="nota-sem-senha">
            {`Sem senha: enviamos um código de ${TAMANHO_CODIGO} dígitos para o seu e-mail. Se ainda não tem conta, ela é criada aqui.`}
          </p>
          <p className="text-xs text-muted">
            Ao continuar, você aceita os{" "}
            <a href="/termos" target="_blank" className="font-medium text-forest underline">
              Termos de Uso
            </a>{" "}
            e a{" "}
            <a href="/privacidade" target="_blank" className="font-medium text-forest underline">
              Política de Privacidade
            </a>
            .
          </p>
        </form>
        </>
      ) : (
        <form onSubmit={conferir} method="post" className="mt-2 space-y-2 lg:mt-6 lg:space-y-4">
          {maisNovo && (
            <p role="status" className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-ink" data-testid="codigo-mais-novo">
              {MSG_CODIGO_MAIS_NOVO_NOUTRA_ABA}
            </p>
          )}
          {aviso ? (
            <p className="flex items-start gap-2 rounded-lg bg-sage-100 px-3 py-2 text-sm text-forest" data-testid="codigo-aviso">
              <CheckCircle2 className="mt-1 h-4 w-4 shrink-0" /> <span className="min-w-0 [overflow-wrap:anywhere]">{aviso}</span>
            </p>
          ) : (
            <p className="flex items-start gap-2 rounded-lg bg-sage-100 px-3 py-2 text-sm text-forest">
              <CheckCircle2 className="mt-1 h-4 w-4 shrink-0" /> <span className="min-w-0 [overflow-wrap:anywhere]">Código enviado para {email.trim()}.</span>
            </p>
          )}
          <CampoCodigo codigo={codigo} onCodigo={setCodigo} aria-label={`Código de ${TAMANHO_CODIGO} dígitos`} />
          <p className="text-xs text-muted" data-testid="codigo-so-vale-o-ultimo">
            {MSG_SO_VALE_O_ULTIMO}
          </p>
          {erro && (
            <p role="alert" data-testid="auth-erro" className="text-sm text-red-600">
              {erro}
            </p>
          )}
          <Button type="submit" className={`w-full ${PRIMARIO_PORTA}`} aria-busy={carregando} disabled={carregando || !codigoCompleto(codigo) || tentativasRestantes(erradas) === 0}>
            {carregando && <Loader2 className="h-4 w-4 motion-safe:animate-spin" />}
            Entrar
          </Button>
          {captcha.widget}
          <button
            type="button"
            data-testid="reenviar-codigo"
            onClick={() => pedirCodigo()}
            disabled={carregando || espera > 0 || !podeEnviar(captcha.ligado, captcha.token)}
            aria-busy={carregando}
            className="min-h-11 w-full text-center text-sm font-medium text-forest hover:text-blue-700 disabled:cursor-not-allowed disabled:text-muted"
          >
            Reenviar código
          </button>
          {espera > 0 && (
            <p className="-mt-2 text-center text-xs text-muted lg:-mt-3" data-testid="reenvio-espera">
              {textoEsperaReenvio(espera)}
            </p>
          )}
          {/* Segurança F3a: "O código não chegou?" divide a linha com o botão de trocar o e-mail (a tela segue cabendo no telemóvel, t2264). */}
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => {
                // ORDEM-1753: trocou de e-mail — o envio anterior (e o e-mail) sai do armazenamento.
                esquecerEnvio(ambienteDoNavegador());
                setEnviadoEm(null);
                setErro(null);
                setAviso(null);
                setMaisNovo(false);
                setNaoChegou(false);
              }}
              className="min-h-11 w-full text-center text-sm text-muted hover:text-ink"
            >
              Usar outro e-mail
            </button>
            <button
              type="button"
              data-testid="codigo-nao-chega-abrir"
              aria-expanded={naoChegou}
              aria-controls="codigo-nao-chega"
              onClick={() => setNaoChegou((v) => !v)}
              className="min-h-11 w-full text-center text-sm font-medium text-forest hover:text-ink"
            >
              {TITULO_CODIGO_NAO_CHEGA}
            </button>
          </div>
          {naoChegou && (
            <ul id="codigo-nao-chega" className="list-disc space-y-1 rounded-lg border border-line py-2 pl-6 pr-3 text-sm text-muted" data-testid="codigo-nao-chega">
              {passosCodigoNaoChega(email.trim()).map((passo) => (
                <li key={passo} className="[overflow-wrap:anywhere]">{passo}</li>
              ))}
              <li>
                Ainda sem código?{" "}
                <a href={HREF_FALE_COM_A_VIVA} className="font-medium text-forest underline" data-testid="codigo-nao-chega-fale">
                  Fale com a Viva
                </a>
                .
              </li>
            </ul>
          )}
          <p className="text-center text-xs text-muted">Não pediu este código? Ignore o e-mail: ninguém entra sem ele.</p>
        </form>
      )}
    </div>
  );
}
