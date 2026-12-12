"use client";

import { CartaoEscolha } from "@/components/anuncio/escolha-assistente";
import { OPCOES_DURACAO_MAXIMA, OPCOES_DURACAO_MINIMA } from "@/lib/anuncio/prazo-anuncio";

/**
 * E2408 — a duração mínima e máxima do anúncio em cartões de escolha única, os MESMOS no assistente (Passo 9) e no
 * editor do anúncio publicado (E193: antes, listas suspensas; o editor tinha campos numéricos livres). Só oferece os
 * valores dentro dos 30 a 180 dias da plataforma; o servidor confere de novo (erroPrazoDoAnuncio).
 */
export function CamposPrazo({
  minPeriod,
  setMinPeriod,
  maxPeriod,
  setMaxPeriod,
}: {
  minPeriod: string;
  setMinPeriod: (v: string) => void;
  maxPeriod: string;
  setMaxPeriod: (v: string) => void;
}) {
  return (
    <>
      <fieldset>
        <legend className="text-sm font-medium text-ink">Duração mínima</legend>
        <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4" role="radiogroup" aria-label="Duração mínima">
          {OPCOES_DURACAO_MINIMA.map((d) => (
            <CartaoEscolha key={d} on={minPeriod === d} onClick={() => setMinPeriod(d)} rotulo={`${d} dias`} testid={`duracao-minima-${d}`} />
          ))}
        </div>
      </fieldset>
      <fieldset className="mt-3">
        <legend className="text-sm font-medium text-ink">Duração máxima</legend>
        <div className="mt-2 grid grid-cols-2 gap-2" role="radiogroup" aria-label="Duração máxima">
          {OPCOES_DURACAO_MAXIMA.map((d) => (
            <CartaoEscolha key={d} on={maxPeriod === d} onClick={() => setMaxPeriod(d)} rotulo={`${d} dias`} testid={`duracao-maxima-${d}`} />
          ))}
        </div>
      </fieldset>
    </>
  );
}
