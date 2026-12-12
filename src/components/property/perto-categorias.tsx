"use client";

import { HeartPulse, GraduationCap, Briefcase, ShoppingCart, Bus } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type { ProximityCategory } from "@/lib/types";
import { ORDEM_CATEGORIAS_PAGINA, type ItemPerto } from "@/lib/anuncio/proximidades";
import { CLASSE_ICONE_LISTA, TRACO_ICONE_LISTA } from "@/lib/anuncio/comodidades-icones";
import { PERTO_A_VISTA, dividir, resumoPertoFechado } from "@/lib/anuncio/abre-fecha";
import { AbreFecha } from "@/components/ui/abre-fecha";

const PROXIMITY_META: Record<ProximityCategory, { label: string; icon: LucideIcon }> = {
  saude: { label: "Saúde", icon: HeartPulse },
  educacao: { label: "Educação", icon: GraduationCap },
  trabalho: { label: "Trabalho", icon: Briefcase },
  mercado: { label: "Mercado", icon: ShoppingCart },
  transporte: { label: "Transporte", icon: Bus },
};

/** PERTO-A: agrupado pelas 5 categorias, na ordem fixa (Saúde, Educação, Trabalho, Mercado, Transporte). */
function Grupos({ itens, testid }: { itens: ItemPerto[]; testid?: string }) {
  return (
    <div className="mt-3 grid gap-4 sm:grid-cols-2" data-testid={testid}>
      {ORDEM_CATEGORIAS_PAGINA.filter((c) => itens.some((p) => p.categoria === c)).map((c) => {
        const meta = PROXIMITY_META[c];
        const Icon = meta.icon;
        return (
          <section key={c} aria-label={meta.label} data-testid={`perto-cat-${c}`}>
            <h4 className="flex items-center gap-2 text-sm font-semibold text-ink">
              <Icon className={CLASSE_ICONE_LISTA} strokeWidth={TRACO_ICONE_LISTA} aria-hidden />
              {meta.label}
            </h4>
            <ul className="mt-2 divide-y divide-line rounded-xl border border-sage-200">
              {itens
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
  );
}

/**
 * "O que tem por perto": a lista visível, agrupada por categoria. E1454 fatia 2 (mockup aprovado): seis linhas à vista e o
 * resto atrás de "Ver tudo o que tem por perto", porque podem ser muitos lugares. O que está atrás aparece no resumo.
 */
export function PertoCategorias({ itens }: { itens: ItemPerto[] }) {
  const { aVista, resto } = dividir(itens, PERTO_A_VISTA);
  return (
    <>
      <Grupos itens={aVista} testid="perto-categorias" />
      {resto.length > 0 && (
        <AbreFecha
          className="mt-2"
          titulo="Ver tudo o que tem por perto"
          resumo={resumoPertoFechado(resto.map((p) => p.nome))}
          testidBotao="perto-ver-tudo"
        >
          <Grupos itens={resto} testid="perto-categorias-resto" />
        </AbreFecha>
      )}
    </>
  );
}
