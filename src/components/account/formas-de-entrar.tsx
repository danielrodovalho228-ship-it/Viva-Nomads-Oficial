import { Panel } from "@/components/dashboard/primitives";
import { createClient } from "@/lib/supabase/server";
import { LOGIN_APPLE_ATIVO, LOGIN_GOOGLE_ATIVO } from "@/lib/flags";
import { TEXTO_FORMAS_DE_ENTRAR, TEXTO_FORMAS_SO_LEITURA, formasDeEntrar } from "@/lib/conta/formas-de-entrar";

/**
 * Minha conta F3 (mockup minha-conta, tela 15) — "Formas de entrar", na Segurança. Lê as ligações do usuário da sessão
 * (no servidor) e as flags dos botões do site; a regra é pura (src/lib/conta/formas-de-entrar.ts). Só leitura nesta
 * fatia: ligar e desligar o Google ou a Apple ficam para depois (ver a descrição do PR).
 */
export async function FormasDeEntrar() {
  const supabase = await createClient();
  let formas = null;
  if (supabase) {
    const { data, error } = await supabase.auth.getUser().catch(() => ({ data: { user: null }, error: true }));
    const user = error ? null : data.user;
    if (user) formas = formasDeEntrar({ identidades: user.identities, google: LOGIN_GOOGLE_ATIVO, apple: LOGIN_APPLE_ATIVO, emailDaConta: user.email ?? null });
  }
  return (
    <Panel title="Formas de entrar" className="mt-6">
      <div data-testid="formas-de-entrar">
        <p className="text-sm text-muted">{TEXTO_FORMAS_DE_ENTRAR}</p>
        {formas === null ? (
          <p role="alert" className="mt-3 text-sm text-red-700" data-testid="formas-de-entrar-falha">
            Não foi possível ler as formas de entrar agora. Recarregue a página em instantes.
          </p>
        ) : (
          <ul className="mt-3 divide-y divide-line">
            {formas.map((f) => (
              <li key={f.chave} className="flex items-center justify-between gap-4 py-3" data-testid="forma-de-entrar" data-forma={f.chave} data-estado={f.estado}>
                <span className="min-w-0">
                  <span className="block font-semibold text-ink">{f.titulo}</span>
                  <span className="block break-words text-sm text-ink">{f.texto}</span>
                </span>
                <span className={f.estado === "nao_ligado" ? "shrink-0 text-sm text-muted" : "shrink-0 text-sm font-semibold text-forest"}>{f.rotuloEstado}</span>
              </li>
            ))}
          </ul>
        )}
        <p className="mt-3 text-sm text-muted">{TEXTO_FORMAS_SO_LEITURA}</p>
      </div>
    </Panel>
  );
}
