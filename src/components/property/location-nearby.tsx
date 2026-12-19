"use client";

import { plural } from "@/lib/plural";
import { useEffect, useState } from "react";
import { MapPin, Maximize2, X } from "lucide-react";
import type { ProximityCategory, Property } from "@/lib/types";
import type { MapMarker } from "@/components/property-map";
import { PropertyMap } from "@/components/property-map-lazy";
import { ROTULO_CATEGORIA, categoriasPresentes, fraseDoRaio, proximidadesDoImovel, proximidadesVisiveis } from "@/lib/anuncio/proximidades";
import { PertoCategorias } from "@/components/property/perto-categorias";
import { MotivoDoPerto } from "@/components/property/motivo-do-perto";
import { useMotivosEstadia } from "@/components/property/use-motivos-estadia";
import { ServicosPorPerto } from "@/components/property/servicos-por-perto";
import { TempoAte } from "@/components/property/tempo-ate";
import { mapaSemBase } from "@/lib/mapa-base";
import { TEXTO_ENDERECO_EXATO } from "@/lib/visitas/endereco-visita";
import { MapaZona, LEGENDA_ZONA } from "@/components/property/mapa-zona";


/**
 * Localização: mapa da REGIÃO aproximada (endereço exato pela regra do A21, TEXTO_ENDERECO_EXATO — regra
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
  // O teto vale para TODOS (cura do D1 da Pista 3, #4666): os 4 públicos saem da lista visível antes de qualquer
  // motivo. O motivo de quem vê só reordena DENTRO deles (no PertoCategorias): trocar o motivo nunca revela um lugar
  // que o anúncio esconde até o aceite.
  const motivo = useMotivosEstadia();
  const proximities = todosProximities.slice(0, MAX_POIS_PUBLICOS);
  const ocultos = todosProximities.length - proximities.length;
  const hasProximities = proximities.length > 0;
  // Mapa em tela cheia (ordem d943f893): mesma área aproximada, maior; Esc ou × fecha.
  const [cheio, setCheio] = useState(false);
  // E1434 (Tela 3): o filtro por categoria; null = "Tudo".
  const [filtro, setFiltro] = useState<ProximityCategory | null>(null);
  const categorias = categoriasPresentes(proximities);
  const filtradas = filtro && categorias.includes(filtro) ? proximities.filter((p) => p.categoria === filtro) : proximities;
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

      {/* E1454 fatia 1: o mapa da ZONA (mockup aprovado). Sem base de mapa, o desenho da zona com o círculo tracejado entra
          no lugar do aviso de erro; com base, o mapa real com a área aproximada e a mesma legenda por baixo. */}
      {semBase ? (
        <MapaZona bairro={property.neighborhood} />
      ) : (
        <figure className="mt-4" data-testid="mapa-zona-real">
          <div className="relative">
            <PropertyMap
              className="aspect-[16/9] w-full"
              center={{ lat: property.lat, lng: property.lng }}
              markers={[marker]}
              approximate
            />
            <button
              type="button"
              onClick={() => setCheio(true)}
              data-testid="ampliar-mapa"
              className="absolute right-3 top-3 z-[5] inline-flex min-h-11 items-center gap-2 rounded-full bg-white/95 px-4 text-xs font-semibold text-ink hover:bg-white"
            >
              <Maximize2 className="h-3.5 w-3.5" /> Ampliar mapa
            </button>
          </div>
          <figcaption className="mt-2 text-xs text-muted" data-testid="mapa-zona-legenda">
            {LEGENDA_ZONA}
          </figcaption>
        </figure>
      )}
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
              Área aproximada de {property.neighborhood}. {TEXTO_ENDERECO_EXATO}
            </p>
          </div>
        </div>
      )}
      <p className="mt-3 flex items-start gap-2 text-sm text-muted">
        <MapPin className="mt-1 h-4 w-4 shrink-0" />
        <span>
          Mostramos a <strong className="text-ink">região aproximada</strong> ({property.neighborhood}).{" "}
          {TEXTO_ENDERECO_EXATO}
        </span>
      </p>

      {hasProximities && (
        <>
          {/* E1434 (mockup aprovado em 11/12/2026, Tela 3): a nota, os filtros e a frase das distâncias. */}
          <div className="mt-6 rounded-xl border border-sage-200 bg-sage-100 px-4 py-3" data-testid="perto-nota">
            <p className="text-sm text-forest">
              <strong>O que há perto.</strong> Quem fica de 30 a 180 dias vive o bairro. {fraseDoRaio(proximities)}
            </p>
          </div>
          {/* E1454 fatia 3: a linha do motivo (tocar para trocar); a troca reordena o bloco na hora. */}
          {motivo.pronto && (
            <MotivoDoPerto motivos={motivo.motivos} saudeConsentida={motivo.saudeConsentida} logado={motivo.logado} aparelho={motivo.aparelho} onGuardar={motivo.guardar} />
          )}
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
          {/* PERTO-A (agrupado por categoria), E1454 fatia 2 (seis linhas à vista, o resto no botão) e fatia 3 (por motivo),
              sobre a lista do filtro do E1434. */}
          <PertoCategorias itens={filtradas} motivos={motivo.motivos} />
          <p className="mt-2 text-xs text-muted" data-testid="perto-distancias">
            Distâncias medidas a partir do endereço do imóvel, conferidas pelo proprietário.
          </p>
          {ocultos > 0 && (
            <p className="mt-2 text-xs text-muted">
              +{ocultos} {plural(ocultos, "ponto", "pontos")} de interesse {plural(ocultos, "revelado", "revelados")} após o aceite da candidatura.
            </p>
          )}
        </>
      )}
      <ServicosPorPerto visiveis={todosProximities} />
      <TempoAte imovelId={property.id} ponto={Number.isFinite(property.lat) && Number.isFinite(property.lng) ? { lat: property.lat, lng: property.lng } : null} />
    </section>
  );
}
