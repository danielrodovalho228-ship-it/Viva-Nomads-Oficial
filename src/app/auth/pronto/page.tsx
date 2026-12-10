import { Logo } from "@/components/ui/logo";
import { IlustracaoViva } from "@/components/ilustracoes/ilustracao-viva";
import { ButtonLink } from "@/components/ui/button";
import { VoltarParaApp } from "@/components/app/voltar-para-app";
import { safeInternalPath } from "@/lib/safe-redirect";
import { ESPACO_BASE_ENTRADA, ESPACO_TOPO_TELA_SIMPLES } from "@/lib/auth/porta-visual";

export const metadata = { title: "E-mail confirmado", robots: { index: false } };

/**
 * Fim da confirmação de e-mail NO CELULAR (o link fica sempre no navegador, por
 * segurança). Mostra "Pronto!" e deixa a pessoa voltar para o app ou seguir no site.
 */
export default async function ProntoPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  const destino = safeInternalPath(next);
  return (
    <div className="flex min-h-screen flex-col items-center p-6 lg:justify-center">
      {/* E1383: a família de entrada ancora em cima abaixo do lg (o logo a 56 px do topo). */}
      <div aria-hidden className={ESPACO_TOPO_TELA_SIMPLES} />
      <div className="w-full max-w-md text-center">
        <Logo href="/" />
        {/* E1374 fornada 2: o desenho da família (o envelope com o visto), no lugar do visto de linha. */}
        <IlustracaoViva nome="confirmado" className="mx-auto mt-12 h-24 w-32" />
        <h1 className="mt-4 font-title text-2xl font-semibold text-ink">Pronto! E-mail confirmado</h1>
        <p className="mt-2 text-sm text-muted">Sua conta está ativa. Se você usa o app, é só voltar para ele e entrar.</p>
        <div className="mt-6 space-y-3">
          <VoltarParaApp />
          <ButtonLink href={destino} variant="outline" className="w-full">
            Continuar no site
          </ButtonLink>
        </div>
      </div>
      <div aria-hidden className={ESPACO_BASE_ENTRADA} />
    </div>
  );
}
