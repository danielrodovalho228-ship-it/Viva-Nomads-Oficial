/*
  Tela 14 do mockup menu-destinos-celular.html: a entrada do "Anuncie o seu imóvel". Só apresentação; o rascunho vem
  da página (getLatestDraft, com a prontidão única). O "← Voltar" é o do painel (voltar-painel.ts).
*/
import Link from "@/components/ui/link";
import { ChevronRight } from "lucide-react";
import { PageTitle } from "@/components/dashboard/primitives";
import { ButtonLink } from "@/components/ui/button";
import { HREF_COMECAR_CADASTRO, TEXTOS_ANUNCIAR as T, hrefContinuarRascunho } from "@/lib/anuncio/entrada-anunciar";

const CARTAO = "mt-4 rounded-xl bg-white p-4 ring-1 ring-line";
const SECAO = "mb-2 text-base font-semibold text-ink";
const TEXTO = "text-sm leading-relaxed text-ink";

export type RascunhoDaEntrada = { id: string; titulo: string; pronto: string } | null;

export function EntradaAnunciar({ rascunho }: { rascunho: RascunhoDaEntrada }) {
  return (
    <section data-testid="anunciar-entrada" className="mx-auto w-full max-w-md">
      <PageTitle title={T.titulo} subtitle={T.contexto} />
      <div className={CARTAO}>
        <h2 className={SECAO}>{T.comoTitulo}</h2>
        <p className={TEXTO}>{T.comoTexto}</p>
      </div>
      <div className={CARTAO}>
        <h2 className={SECAO}>{T.custoTitulo}</h2>
        <p className={TEXTO}>{T.custoTexto}</p>
      </div>
      {rascunho && (
        <div data-testid="anunciar-rascunho" className={`${CARTAO} flex items-center justify-between gap-3`}>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-ink">{T.rascunhoTitulo}</p>
            <p className="mt-1 break-words text-sm text-muted">
              {rascunho.titulo} · {rascunho.pronto}
            </p>
          </div>
          <Link
            href={hrefContinuarRascunho(rascunho.id)}
            data-testid="anunciar-continuar"
            className="inline-flex min-h-11 shrink-0 items-center gap-1 text-sm font-semibold text-forest"
          >
            {T.continuar}
            <ChevronRight className="h-4 w-4" aria-hidden />
          </Link>
        </div>
      )}
      <ButtonLink href={HREF_COMECAR_CADASTRO} variant="primary" className="mt-6 w-full" data-testid="anunciar-comecar">
        {T.comecar}
      </ButtonLink>
    </section>
  );
}
