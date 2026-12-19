"use client";

import { VazioOnboardingBloco } from "@/components/onboarding/vazio-onboarding";
import { VAZIOS_ONBOARDING } from "@/lib/onboarding/vazios";

import { GitCompare } from "lucide-react";
import { PageTitle } from "@/components/dashboard/primitives";
import { PropertyCard } from "@/components/property-card";
import { ButtonLink } from "@/components/ui/button";
import { FavoritosTabs } from "@/components/dashboard/favoritos-tabs";
import { useFavoritos } from "@/lib/use-favoritos";
import { SkeletonCartao } from "@/components/ui/skeleton";
import { BarraCompararDaPagina } from "@/components/busca/barra-comparar";

export default function FavoritesPage() {
  const { favoritos: favorites, ids, loading } = useFavoritos();

  return (
    <>
      <PageTitle
        title="Favoritos"
        subtitle="Imóveis que você salvou para comparar depois."
        action={
          favorites.length >= 2 ? (
            <ButtonLink href="/dashboard/comparar" variant="gold">
              <GitCompare className="h-4 w-4" /> Comparar
            </ButtonLink>
          ) : undefined
        }
      />
      <FavoritosTabs />

      {/* E1389: a faixa "Comparar (N)" acima da lista (E529), faixa normal da página. */}
      <BarraCompararDaPagina />
      {loading && favorites.length === 0 && ids.length > 0 ? (
        <div className="grid auto-rows-fr gap-x-6 gap-y-8 sm:grid-cols-2 xl:grid-cols-4" aria-busy="true" data-testid="favoritos-carregando">
          {ids.map((id) => (
            <SkeletonCartao key={id} />
          ))}
        </div>
      ) : favorites.length === 0 ? (
        <VazioOnboardingBloco vazio={VAZIOS_ONBOARDING.favoritos} ilustracao="favoritos" />
      ) : (
        <div className="grid auto-rows-fr gap-x-6 gap-y-8 sm:grid-cols-2 xl:grid-cols-4">
          {favorites.map((p) => (
            <PropertyCard key={p.id} property={p} />
          ))}
        </div>
      )}
      {/* Menu tela 8 (mockup menu-destinos-celular.html): de volta à busca, de onde vem o coração. Prova das 18h ao #4691
          (Gerente, 14/12): sempre, também sem nenhum favorito ainda. */}
      <div className="mt-8 flex justify-center">
        <ButtonLink href="/buscar" variant="secondary" data-testid="favoritos-voltar-busca">
          Voltar à busca
        </ButtonLink>
      </div>
    </>
  );
}
