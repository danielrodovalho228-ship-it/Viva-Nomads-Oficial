"use client";

import { GitCompare } from "lucide-react";
import { PropertyCard, PRIMEIRA_FILEIRA } from "@/components/property-card";
import { ButtonLink } from "@/components/ui/button";
import { useFavoritos } from "@/lib/use-favoritos";
import { SkeletonCartao } from "@/components/ui/skeleton";
import { IlustracaoViva } from "@/components/ilustracoes/ilustracao-viva";
import { BarraCompararDaPagina } from "@/components/busca/barra-comparar";

/** Lista pública de favoritos (guardados no navegador; logado, é a mesma do painel). */
export function FavoritosLista() {
  const { favoritos, ids, loading } = useFavoritos();
  return (
    <div className="container-page py-6" data-testid="favoritos">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-title text-2xl font-semibold tabular-nums text-ink">Favoritos ({ids.length})</h1>
        {favoritos.length >= 2 && (
          <ButtonLink href="/dashboard/comparar" variant="gold">
            <GitCompare className="h-4 w-4" /> Comparar
          </ButtonLink>
        )}
      </div>
      {/* E1389: a faixa "Comparar (N)" acima da lista (E529), faixa normal da página. */}
      <BarraCompararDaPagina />
      {ids.length === 0 ? (
        // E1370 (mockup amostras-ilustracoes-viva.html, amostra 2): o desenho dos favoritos em cima, o texto e o botão ao centro.
        <div className="mt-4 flex flex-col items-center rounded-xl border border-line bg-white p-6 text-center" data-testid="favoritos-vazio">
          <IlustracaoViva nome="favoritos" className="h-35 w-48" />
          <p className="mt-4 text-ink">Nenhum favorito ainda. Toque no coração dos imóveis que gostar para guardá-los aqui.</p>
          <ButtonLink href="/buscar" variant="primary" className="mt-4">
            Explorar imóveis
          </ButtonLink>
        </div>
      ) : (
        <div className="mt-6 grid auto-rows-fr gap-x-6 gap-y-8 sm:grid-cols-2 xl:grid-cols-4" data-testid="favoritos-grade" aria-busy={loading}>
          {/* Carregando: esqueleto no formato do cartão, um por favorito guardado (Prompt 40). */}
          {loading && favoritos.length === 0
            ? ids.map((id) => <SkeletonCartao key={id} />)
            : favoritos.map((p, i) => <PropertyCard key={p.id} property={p} prioridade={i < PRIMEIRA_FILEIRA} />)}
        </div>
      )}
    </div>
  );
}
