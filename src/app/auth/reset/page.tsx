"use client";

import { useEffect, useState } from "react";
import Link from "@/components/ui/link";
import { useRouter } from "next/navigation";
import { Lock, Loader2, AlertTriangle } from "lucide-react";
import { Logo } from "@/components/ui/logo";
import { IlustracaoViva } from "@/components/ilustracoes/ilustracao-viva";
import { Button, ButtonLink } from "@/components/ui/button";
import { PRIMARIO_PORTA } from "@/lib/auth/porta-visual";
import { PasswordInput } from "@/components/ui/password-input";
import { createClient } from "@/lib/supabase/client";
import { friendlyAuthError, MIN_PASSWORD } from "@/lib/auth-errors";
import { elevarParaAal2 } from "@/lib/seguranca/elevar-aal2";
import { useCelularNoNavegador, VoltarParaApp } from "@/components/app/voltar-para-app";
import { SkeletonLinhas } from "@/components/ui/skeleton";
import { ESPACO_BASE_ENTRADA, ESPACO_TOPO_TELA_SIMPLES } from "@/lib/auth/porta-visual";

type Phase = "checking" | "ready" | "invalid" | "done";

/**
 * Redefinição de senha (destino do link enviado por e-mail).
 *
 * O link de recuperação chega como `?code=...` (PKCE). É preciso TROCAR esse
 * código por uma sessão de recuperação (`exchangeCodeForSession`) ANTES de
 * `updateUser` — sem isso, salvar a nova senha falha ("sessão ausente"). Link
 * expirado/já usado → mensagem clara, não tela de erro genérica.
 */
export default function ResetPasswordPage() {
  const router = useRouter();
  const [phase, setPhase] = useState<Phase>("checking");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [codigo, setCodigo] = useState("");
  const [pedirCodigo, setPedirCodigo] = useState(false); // 2FA ativo: troca de senha exige o código
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const celular = useCelularNoNavegador();

  // Estabelece a sessão de recuperação a partir do link antes de mostrar o form.
  //
  // O `createBrowserClient` (@supabase/ssr) usa PKCE com `detectSessionInUrl`:
  // ele JÁ troca o `?code=` do link automaticamente e emite `PASSWORD_RECOVERY`.
  // Por isso NÃO tentamos trocar o código de novo às cegas — um segundo
  // `exchangeCodeForSession` no mesmo código LANÇA erro e, sem try/catch,
  // deixava a tela travada em "Validando o link…". Aqui: ouvimos o evento,
  // conferimos a sessão e, só como último recurso, trocamos o código — sempre
  // com timeout para nunca ficar preso.
  useEffect(() => {
    const supabase = createClient();
    // Modo demonstração (sem Supabase): segue direto para o formulário.
    if (!supabase) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setPhase("ready");
      return;
    }

    let settled = false;
    const markReady = () => {
      if (!settled) {
        settled = true;
        setPhase("ready");
      }
    };

    // A troca automática do link emite PASSWORD_RECOVERY/SIGNED_IN (assíncrono).
    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      if (session || event === "PASSWORD_RECOVERY" || event === "SIGNED_IN") markReady();
    });

    (async () => {
      try {
        // A detecção automática pode já ter criado a sessão de recuperação.
        const { data } = await supabase.auth.getSession();
        if (data.session) return markReady();

        // Fallback: troca manual do código (protegida — pode já ter sido usado).
        const code = new URLSearchParams(window.location.search).get("code");
        if (code) {
          try {
            const { error } = await supabase.auth.exchangeCodeForSession(code);
            if (!error) return markReady();
          } catch {
            /* código já consumido pela detecção automática — segue para o timeout */
          }
        }
      } catch {
        /* ignora — o timeout abaixo decide */
      }

      // Dá um instante para o evento assíncrono chegar; senão, link inválido.
      setTimeout(async () => {
        if (settled) return;
        const { data } = await supabase.auth.getSession();
        if (data.session) markReady();
        else {
          settled = true;
          setPhase("invalid");
        }
      }, 2000);
    })();

    return () => sub.subscription.unsubscribe();
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (password.length < MIN_PASSWORD) {
      setError(`A senha deve ter pelo menos ${MIN_PASSWORD} caracteres.`);
      return;
    }
    if (password !== confirm) {
      setError("A senha e a confirmação não coincidem.");
      return;
    }
    const supabase = createClient();
    setLoading(true);
    try {
      if (supabase) {
        const elevacao = await elevarParaAal2(supabase, codigo);
        if (!elevacao.ok) {
          setPedirCodigo(elevacao.pedirCodigo);
          setError(elevacao.erro);
          return;
        }
        const { error } = await supabase.auth.updateUser({ password });
        if (error) throw error;
      }
      setPhase("done");
      // No celular, a pessoa escolhe: voltar para o app ou entrar no site.
      if (!celular) setTimeout(() => router.push("/auth"), 2500);
    } catch (err) {
      setError(friendlyAuthError(err instanceof Error ? err.message : ""));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col items-center p-6 lg:justify-center">
      {/* E1383: a família de entrada ancora em cima abaixo do lg (o logo a 56 px do topo). */}
      <div aria-hidden className={ESPACO_TOPO_TELA_SIMPLES} />
      <div className="w-full max-w-md">
        <Logo href="/" />

        {phase === "checking" && (
          <div className="mt-12">
            <SkeletonLinhas linhas={3} testid="reset-validando" />
          </div>
        )}

        {phase === "invalid" && (
          <div className="mt-12 text-center">
            <div className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-amber-50">
              <AlertTriangle className="h-7 w-7 text-amber-600" />
            </div>
            <h1 className="mt-4 font-title text-2xl font-semibold text-ink">Link inválido ou expirado</h1>
            <p className="mt-2 text-sm text-muted">
              Este link de recuperação não é mais válido (pode ter expirado ou já ter sido usado).
              Peça um novo para redefinir sua senha.
            </p>
            <ButtonLink href="/auth" className="mt-6">
              Pedir novo link
            </ButtonLink>
          </div>
        )}

        {phase === "done" && (
          <div className="mt-12 text-center">
            {/* E1374 fornada 2: o desenho da família (o escudo com o visto). */}
            <IlustracaoViva nome="seguranca" className="mx-auto h-24 w-32" />
            <h1 className="mt-4 font-title text-2xl font-semibold text-ink">Pronto! Senha redefinida</h1>
            <p className="mt-2 text-sm text-muted">
              {celular ? "Você já pode entrar com a nova senha, no app ou no site." : "Tudo certo! Você já pode entrar com a nova senha. Redirecionando…"}
            </p>
            {celular && (
              <div className="mt-6 space-y-3">
                <VoltarParaApp />
                <ButtonLink href="/auth" variant="outline" className="w-full">
                  Entrar no site
                </ButtonLink>
              </div>
            )}
          </div>
        )}

        {phase === "ready" && (
          <>
            <h1 className="mt-12 font-title text-2xl font-semibold text-ink">Criar nova senha</h1>
            <p className="mt-2 text-sm text-muted">
              Escolha uma nova senha para sua conta. Mínimo de {MIN_PASSWORD} caracteres.
            </p>
            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              <PasswordInput
                leadingIcon={Lock}
                placeholder="Nova senha"
                value={password}
                onChange={setPassword}
                required
                autoComplete="new-password"
                className="rounded-xl border border-sage-200 bg-white px-4 focus-within:border-sage"
                inputClassName="text-base sm:text-sm"
              />
              <PasswordInput
                leadingIcon={Lock}
                placeholder="Confirmar nova senha"
                value={confirm}
                onChange={setConfirm}
                required
                autoComplete="new-password"
                className="rounded-xl border border-sage-200 bg-white px-4 focus-within:border-sage"
                inputClassName="text-base sm:text-sm"
              />
              {pedirCodigo && (
                <input
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={7}
                  aria-label="Código de 6 dígitos do app autenticador"
                  placeholder="Código do autenticador (6 dígitos)"
                  value={codigo}
                  onChange={(e) => setCodigo(e.target.value.replace(/[^\d\s]/g, ""))}
                  className="w-full rounded-xl border border-sage-200 bg-white px-4 py-3 text-sm focus:border-sage focus:outline-none"
                />
              )}
              {error && <p className="text-sm text-red-600">{error}</p>}
              <Button type="submit" className={`w-full ${PRIMARIO_PORTA}`} aria-busy={loading} disabled={loading}>
                {loading && <Loader2 className="h-4 w-4 motion-safe:animate-spin" />}
                Salvar nova senha
              </Button>
            </form>
            <p className="mt-4 text-center text-sm text-muted">
              <Link href="/auth" className="hover:text-forest">
                Voltar ao login
              </Link>
            </p>
          </>
        )}
      </div>
      <div aria-hidden className={ESPACO_BASE_ENTRADA} />
    </div>
  );
}
