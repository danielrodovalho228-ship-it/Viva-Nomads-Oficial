import Link from "next/link";
import { ChevronRight, Plus } from "lucide-react";
import { ButtonLink } from "@/components/ui/button";
import { BrandImage } from "@/components/brand-image";
import { HREF_ANUNCIAR_OUTRA, type LinhaDaEscolha } from "@/lib/painel/escolher-casa";

/**
 * E1425, destinos do menu (mockup menu-destinos-celular, tela 6): "Editar anúncio" pede primeiro qual casa. Cada linha
 * leva ao cadastro daquela casa (publicada → o editor; rascunho → onde parou). As regras estão em lib/painel/escolher-casa.
 */
export function EscolherCasa({ linhas }: { linhas: readonly LinhaDaEscolha[] }) {
  return (
    <div className="mx-auto max-w-2xl" data-testid="escolher-casa">
      <h1 className="font-title text-2xl font-semibold text-ink sm:text-[28px]" data-titulo-pagina>
        Editar anúncio
      </h1>
      {linhas.length === 0 ? (
        <div className="mt-4 rounded-lg border border-line bg-white p-4 sm:p-6" data-testid="escolher-casa-vazio">
          <p className="text-sm text-ink">Você ainda não tem casa anunciada.</p>
          <ButtonLink href={HREF_ANUNCIAR_OUTRA} className="mt-4 w-full sm:w-auto" data-testid="escolher-casa-anunciar">
            <Plus className="h-4 w-4" aria-hidden /> Anunciar uma casa
          </ButtonLink>
        </div>
      ) : (
        <>
          <p className="mt-1 text-sm text-muted sm:text-base">Escolha a casa que você quer editar.</p>
          <ul className="mt-4 divide-y divide-line rounded-lg border border-line bg-white" aria-label="Suas casas">
            {linhas.map((l) => (
              <li key={l.id}>
                <Link href={l.href} className="block px-4 py-3 text-ink hover:bg-surface-2" data-testid="escolher-casa-linha" data-imovel={l.id}>
                  {/* Mockup 12/12: a foto da casa por cima do nome. Sem foto, nenhuma moldura (t622). */}
                  {l.foto && (
                    <span className="mb-3 block" data-testid="escolher-casa-foto">
                      <BrandImage src={l.foto} alt={l.nome} sizes="(min-width: 672px) 640px, 100vw" className="aspect-[16/7] w-full" />
                    </span>
                  )}
                  <span className="flex min-h-11 items-center gap-3">
                    <span className="min-w-0 flex-1">
                      <span className="block font-semibold">{l.nome}</span>
                      <span className="block text-sm text-muted">{l.estado}</span>
                    </span>
                    <span className="inline-flex shrink-0 items-center gap-1 text-sm font-medium text-forest">
                      {l.acao} <ChevronRight className="h-4 w-4" aria-hidden />
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
          <ButtonLink href={HREF_ANUNCIAR_OUTRA} variant="outline" className="mt-4 w-full" data-testid="escolher-casa-anunciar">
            <Plus className="h-4 w-4" aria-hidden /> Anunciar outra casa
          </ButtonLink>
        </>
      )}
    </div>
  );
}
