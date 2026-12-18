"use client";

import Link from "@/components/ui/link";
import { useState, useSyncExternalStore } from "react";
import {
  assinarComparar as assinar,
  CHAVE_SELECAO_COMPARAR,
  gravarSelecaoComparar as gravarSelecao,
  lerBrutoComparar as lerBruto,
} from "@/components/busca/selecao-comparar";
import { alternarSelecao, hrefComparar, idsDeComparar, MIN_COMPARAR } from "@/lib/busca/comparar";

/** A seleção do comparativo, guardada no aparelho — E1389: a mesma da caixa "Comparar" dos cartões (selecao-comparar). */
export const CHAVE_COMPARAR = CHAVE_SELECAO_COMPARAR;

/**
 * E1358: a entrada do /comparar na página do anúncio. Junta este imóvel à comparação (até 3) e, com 2 ou mais,
 * leva ao comparativo. Textos aprovados pelo coordenador (08/12).
 */
export function CompararNoAnuncio({ propertyId, className }: { propertyId: string; className?: string }) {
  // No servidor e na hidratação, nada marcado; depois, a seleção do aparelho.
  const ids = idsDeComparar(useSyncExternalStore(assinar, lerBruto, () => ""));
  const [aviso, setAviso] = useState<string | null>(null);

  const marcado = ids.includes(propertyId);
  const pronto = ids.length >= MIN_COMPARAR;

  return (
    <div className={className} data-testid="comparar-anuncio">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
        <button
          type="button"
          aria-pressed={marcado}
          onClick={() => {
            const r = alternarSelecao(idsDeComparar(lerBruto()), propertyId);
            gravarSelecao(r.ids);
            setAviso(r.aviso);
          }}
          className="inline-flex min-h-11 items-center text-sm font-semibold text-ink underline underline-offset-4 hover:text-forest"
          data-testid="comparar-anuncio-marcar"
        >
          {marcado ? "Tirar da comparação" : "Adicionar à comparação"}
        </button>
        {pronto && (
          <Link
            href={hrefComparar(ids)}
            className="inline-flex min-h-11 items-center text-sm font-semibold text-forest underline underline-offset-4"
            data-testid="comparar-anuncio-abrir"
          >
            Comparar ({ids.length})
          </Link>
        )}
      </div>
      {aviso && (
        <p role="status" className="text-sm text-ink" data-testid="comparar-anuncio-aviso">
          {aviso}
        </p>
      )}
    </div>
  );
}
