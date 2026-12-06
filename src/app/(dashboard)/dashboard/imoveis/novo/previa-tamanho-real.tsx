"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Maximize2, MapPin, X } from "lucide-react";
import { PropertyGallery } from "@/components/property-gallery";
import { PriceCard } from "@/components/property/price-card";
import { DestaquesImovel } from "@/components/property/destaques-imovel";
import { mesesDoCartao } from "@/lib/cartao-preco";
import { linhaLocalizacao } from "@/lib/localizacao";
import type { Property } from "@/lib/types";
import { cn } from "@/lib/utils";

/**
 * E161: "Ver no tamanho real" — o anúncio como o morador vai ver, com as PEÇAS da página do imóvel (a galeria e o cartão
 * de preço) na MESMA régua dela (1536 px, px-4/sm:px-8, coluna lateral 22rem/26rem). No computador a prévia lateral
 * do assistente tem a largura do cartão lateral do anúncio; a foto no tamanho real (480 px de altura, a coluna inteira)
 * só cabe aqui, por cima do assistente. No celular, onde não há prévia lateral, é o único caminho para ver o anúncio.
 */
export function BotaoTamanhoReal({ imovel, className }: { imovel: Property; className?: string }) {
  const [aberto, setAberto] = useState(false);
  useEffect(() => {
    if (!aberto) return;
    // E1328 (t474 a 390): aberta de dentro da folha do "Ver prévia", o Esc fecha só esta camada (a de cima). Ouvido na
    // captura, para antes de chegar ao Esc da folha, que fecharia as duas.
    const fechar = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.stopPropagation();
      setAberto(false);
    };
    document.addEventListener("keydown", fechar, true);
    const antes = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", fechar, true);
      document.body.style.overflow = antes;
    };
  }, [aberto]);
  return (
    <>
      <button
        type="button"
        onClick={() => setAberto(true)}
        className={cn("inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-forest underline underline-offset-4", className)}
        data-testid="previa-tamanho-real-abrir"
      >
        <Maximize2 className="h-4 w-4" aria-hidden /> Ver no tamanho real
      </button>
      {/* No document.body: aberta da coluna lateral (sticky = outro contexto de empilhamento), ela ficava por baixo do
          topo e do rodapé do assistente. E1328: a 390 abre de dentro da folha do "Ver prévia" (z-[90]); fica por cima dela. */}
      {aberto &&
        createPortal(
        <div role="dialog" aria-modal="true" aria-label="O anúncio no tamanho real" className="fixed inset-0 z-[100] overflow-y-auto bg-white" data-testid="previa-tamanho-real">
          <div className="sticky top-0 z-10 flex h-16 items-center justify-between gap-2 border-b border-line bg-white px-4 sm:px-8">
            <p className="text-sm font-semibold text-ink">Assim o morador vê o seu anúncio</p>
            <button
              type="button"
              onClick={() => setAberto(false)}
              className="inline-flex min-h-11 items-center gap-2 rounded-lg px-2 text-sm font-semibold text-ink hover:bg-surface-2"
              data-testid="previa-tamanho-real-fechar"
            >
              <X className="h-5 w-5" aria-hidden /> Fechar
            </button>
          </div>
          {/* A régua da página do imóvel (property-detail, imovel-largura-total). */}
          <div className="mx-auto w-full max-w-[1536px] px-4 py-8 sm:px-8" data-testid="previa-real-largura">
            <PropertyGallery photos={imovel.photos} title={imovel.title} readyToLive={imovel.readyToLiveBadge} />
            <div className="mt-6 grid gap-8 lg:grid-cols-[minmax(0,1fr)_22rem] xl:grid-cols-[minmax(0,1fr)_26rem] xl:gap-12">
              <header className="min-w-0">
                <div className="flex items-center gap-2 text-sm text-muted">
                  <MapPin className="h-4 w-4" /> {linhaLocalizacao(imovel.neighborhood, imovel.city, imovel.state)}
                </div>
                <h1 className="mt-2 text-2xl font-semibold text-ink lg:text-[28px]">{imovel.title}</h1>
                {/* E262 (b): os mesmos destaques da página pública (property-detail), logo abaixo do título. */}
                <div className="mt-4">
                  <DestaquesImovel property={imovel} />
                </div>
              </header>
              <aside data-testid="previa-real-cartao">
                <PriceCard
                  property={imovel}
                  meses={mesesDoCartao(undefined, imovel.minPeriodDays)}
                  actions={<p className="text-xs text-muted">Aqui o morador vê o botão “Pedir para morar”.</p>}
                />
              </aside>
            </div>
          </div>
        </div>,
          document.body,
        )}
    </>
  );
}
