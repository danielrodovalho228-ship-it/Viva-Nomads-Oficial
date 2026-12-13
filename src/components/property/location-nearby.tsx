"use client";

import { useEffect, useState } from "react";
import { MapPin, Maximize2, X } from "lucide-react";
import type { ProximityCategory, Property } from "@/lib/types";
import type { MapMarker } from "@/components/property-map";
import { PropertyMap } from "@/components/property-map-lazy";
import { ROTULO_CATEGORIA, categoriasPresentes, proximidadesDoImovel, proximidadesVisiveis } from "@/lib/anuncio/proximidades";
import { ICONE_CATEGORIA } from "@/components/property/icone-categoria";
import { ServicosPorPerto } from "@/components/property/servicos-por-perto";
import { TempoAte } from "@/components/property/tempo-ate";
import { mapaSemBase } from "@/lib/mapa-base";
import { CLASSE_ICONE_LISTA, TRACO_ICONE_LISTA } from "@/lib/anuncio/comodidades-icones";


/**
 * Localização: mapa da REGIÃO aproximada (endereço exato só após o aceite — regra
 * de privacidade preservada) + lista de proximidades úteis. Se não houver
 * proximidades cadastradas, mostra só o mapa e o aviso de privacidade.
 */
export function LocationNearby({ property }: { property: Property }) {
  const marker: MapMarker = {
    id: property.id,
    lat: property.lat,
    lng: property.lng,
    label: "Imóvel",
    kind: "property",
  };
  // Antes do aceite, limitamos os POIs exibidos para não re-identificar o
  // endereço por combinação (item 4 do QA): no máximo 4, sem a lista completa.
  const MAX_POIS_PUBLICOS = 4;
  // PERTO-B: FONTE ÚNICA — a lista visível (texto calculado, até 3 por categoria); os chips leem a mesma.
  const todosProximities = proximidadesVisiveis(proximidadesDoImovel(property));
  const proximities = todosProximities.slice(0, MAX_POIS_PUBLICOS);
  const ocultos = todosProximities.length - proximities.length;
  const hasProximities = proximities.length > 0;
  // Mapa em tela cheia (ordem d943f893): mesma área aproximada, maior; Esc ou × fecha.
  const [cheio, setCheio] = useState(false);
  // E1434 (Tela 3): o filtro por categoria; null = "Tudo".
  const [filtro, setFiltro] = useState<ProximityCategory | null>(null);
  const categorias = categoriasPresentes(proximities);
  const mostradas = filtro && categorias.includes(filtro) ? [filtro] : categorias;
  const semBase = mapaSemBase();
  useEffect(() => {
    if (!cheio) return;
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setCheio(false);
    document.addEventListener("keydown", esc);
    const antes = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", esc);
      document.body.style.overflow = antes;
    };
  }, [cheio]);

  return (
    <section aria-labelledby="localizacao-title">
      <h2 id="localizacao-title" className="font-title text-2xl font-semibold text-ink">
        Localização
      </h2>

      <div className="relative mt-4">
        <PropertyMap
          className="aspect-[16/9] w-full"
          center={{ lat: property.lat, lng: property.lng }}
          markers={[marker]}
          approximate
        />
        {/* Varredura 01/11: sem base de mapa o aviso do E419 cobre o quadro — "Ampliar mapa" ficava por baixo, sem uso. */}
        {!semBase && (
          <button
            type="button"
            onClick={() => setCheio(true)}
            data-testid="ampliar-mapa"
            className="absolute right-3 top-3 z-[5] inline-flex min-h-11 items-center gap-2 rounded-full bg-white/95 px-4 text-xs font-semibold text-ink hover:bg-white"
          >
            <Maximize2 className="h-3.5 w-3.5" /> Ampliar mapa
          </button>
        )}
      </div>
      {cheio && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Mapa da região aproximada"
          data-testid="mapa-tela-cheia"
          className="fixed inset-0 z-[90] bg-night/60 p-0 sm:p-6"
          onClick={() => setCheio(false)}
        >
          <div className="relative h-full w-full overflow-hidden bg-white sm:rounded-xl" onClick={(e) => e.stopPropagation()}>
            <PropertyMap
              className="h-full w-full"
              center={{ lat: property.lat, lng: property.lng }}
              markers={[marker]}
              approximate
            />
            <button
              type="button"
              onClick={() => setCheio(false)}
              aria-label="Fechar mapa"
              className="absolute right-3 top-3 z-[5] grid h-10 w-10 place-items-center rounded-full bg-white text-ink "
            >
              <X className="h-5 w-5" />
            </button>
            {/* E531: no topo — no rodapé a legenda cobria a atribuição do mapa (canto inferior direito, obrigatória). E658: a legenda
                começa DEPOIS do zoom (topo esquerdo, 34 px + margem): com left-3 ela cobria o botão (+) e só o (−) aparecia. */}
            <p data-testid="mapa-tela-cheia-legenda" className="absolute left-14 right-16 top-3 z-[5] rounded-xl bg-white/95 px-3 py-2 text-xs text-muted">
              Área aproximada de {property.neighborhood}. O endereço exato é liberado após o aceite da candidatura.
            </p>
          </div>
        </div>
      )}
      <p className="mt-3 flex items-start gap-2 text-sm text-muted">
        <MapPin className="mt-1 h-4 w-4 shrink-0" />
        <span>
          Mostramos a <strong className="text-ink">região aproximada</strong> ({property.neighborhood}). O endereço
          exato é liberado após o aceite da candidatura.
        </span>
      </p>

      {hasProximities && (
        <>
          {/* E1434 (mockup aprovado em 11/12/2026, Tela 3): a nota, os filtros e as categorias do mockup. */}
          <div className="mt-6 rounded-xl border border-sage-200 bg-sage-100 px-4 py-3" data-testid="perto-nota">
            <p className="text-sm text-forest">
              <strong>O que há perto.</strong> Quem fica de 30 a 180 dias vive o bairro. Estas são as referências a até 2 km do imóvel.
            </p>
          </div>
          {categorias.length > 1 && (
            <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Filtrar por categoria" data-testid="perto-filtros">
              {[null, ...categorias].map((c) => {
                const ativo = (filtro && categorias.includes(filtro) ? filtro : null) === c;
                return (
                  <button
                    key={c ?? "tudo"}
                    type="button"
                    aria-pressed={ativo}
                    onClick={() => setFiltro(c)}
                    className={`min-h-9 rounded-full px-3 text-xs font-semibold ${ativo ? "bg-forest text-white" : "bg-surface-2 text-muted hover:text-ink"}`}
                    data-testid={`perto-filtro-${c ?? "tudo"}`}
                  >
                    {c ? ROTULO_CATEGORIA[c] : "Tudo"}
                  </button>
                );
              })}
            </div>
          )}
          <div className="mt-3 grid gap-4 sm:grid-cols-2" data-testid="perto-categorias">
            {mostradas.map((c) => {
              const Icon = ICONE_CATEGORIA[c];
              return (
                <section key={c} aria-label={ROTULO_CATEGORIA[c]} data-testid={`perto-cat-${c}`}>
                  <h4 className="flex items-center gap-2 text-sm font-semibold text-ink">
                    <Icon className={CLASSE_ICONE_LISTA} strokeWidth={TRACO_ICONE_LISTA} aria-hidden />
                    {ROTULO_CATEGORIA[c]}
                  </h4>
                  <ul className="mt-2 divide-y divide-line rounded-xl border border-sage-200">
                    {proximities
                      .filter((p) => p.categoria === c)
                      .map((p) => (
                        <li key={`${p.categoria}-${p.nome}`} className="flex items-baseline justify-between gap-3 px-4 py-3">
                          <span className="min-w-0 text-sm font-medium text-ink">{p.nome}</span>
                          <span className="shrink-0 text-xs text-muted" data-testid="proximidade-texto">
                            {p.texto}
                          </span>
                        </li>
                      ))}
                  </ul>
                </section>
              );
            })}
          </div>
          <p className="mt-2 text-xs text-muted" data-testid="perto-distancias">
            Distâncias medidas a partir do endereço do imóvel, conferidas pelo proprietário.
          </p>
          {ocultos > 0 && (
            <p className="mt-2 text-xs text-muted">
              +{ocultos} ponto(s) de interesse revelados após o aceite da candidatura.
            </p>
          )}
        </>
      )}
      <ServicosPorPerto visiveis={todosProximities} />
      <TempoAte imovelId={property.id} ponto={Number.isFinite(property.lat) && Number.isFinite(property.lng) ? { lat: property.lat, lng: property.lng } : null} />
    </section>
  );
}
