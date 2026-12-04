import { Button } from "@/components/ui/button";
import { BotaoApple } from "@/components/auth/botao-apple";
import { LogoGoogle } from "@/components/auth/logo-google";
import { blocoSocial, type ProvedorSocial } from "@/lib/auth/provedores-sociais";

/**
 * E1311 — o bloco do login social da entrada: o divisor "ou", os botões e o aviso do e-mail do Google. Desenha só o
 * que blocoSocial manda (condição 2 do coordenador): sem nenhum botão, não desenha nada, nem o "ou", nem buraco.
 * Os símbolos são os oficiais (condição 1): o "G" de quatro cores do Google e a maçã no botão preto da Apple.
 */
export function BlocoSocial({
  sociais,
  ocupado,
  aoEscolher,
  avisoGoogle,
}: {
  sociais: ProvedorSocial[];
  ocupado: boolean;
  aoEscolher: (p: ProvedorSocial) => void;
  /** O aviso do e-mail do Google (o texto vem da página, que sabe se o cadastro está aberto). */
  avisoGoogle: string;
}) {
  const bloco = blocoSocial(sociais);
  if (!bloco.divisor) return null;
  return (
    <div data-testid="bloco-social">
      <div className="my-6 flex items-center gap-3 text-xs text-muted" data-testid="divisor-ou">
        <span className="h-px flex-1 bg-sage-200" /> ou <span className="h-px flex-1 bg-sage-200" />
      </div>
      <div className="space-y-3">
        {/* LOGIN-APPLE: a Apple vem primeiro e só com LOGIN_APPLE_ATIVO; com a flag desligada, só o Google, como antes. */}
        {bloco.botoes.map((p) =>
          p === "apple" ? (
            <BotaoApple key={p} disabled={ocupado} onClick={() => aoEscolher("apple")} />
          ) : (
            <Button key={p} variant="outline" className="w-full" type="button" disabled={ocupado} onClick={() => aoEscolher("google")}>
              <LogoGoogle /> Continuar com Google
            </Button>
          )
        )}
      </div>
      {bloco.avisoGoogle && (
        <p data-testid="aviso-email-google" className="mt-3 text-center text-xs text-muted">
          {avisoGoogle}
        </p>
      )}
    </div>
  );
}
