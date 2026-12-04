"use client";

import { ImageIcon, MapPin } from "lucide-react";
import { propertyTypeLabel } from "@/lib/amenities";
import { linhaPrevia, localPrevia, tituloDaPrevia } from "@/lib/anuncio/assistente-telas";
import { calcularTudoIncluido } from "@/lib/precos";
import { formatBRL } from "@/lib/utils";
import { useRascunhoVivo } from "./rascunho-vivo";

/**
 * Cadastro v2 (E1328) — a prévia do anúncio ao vivo, na coluna da direita (computador) ou na folha "Ver prévia"
 * (telemóvel): o que o morador vai ver, a montar-se enquanto o dono preenche.
 * CÓPIA declarada de src/app/(dashboard)/dashboard/imoveis/novo/previa-anuncio.tsx (pasta do assistente, da Code 2 e da
 * sequência): as mesmas funções de texto (tituloDaPrevia, linhaPrevia, localPrevia), sem a sombra do cartão (régua: só
 * borda) e com o total do mês quando o dono já escolheu o valor (calcularTudoIncluido, a mesma conta do cartão da busca).
 */
export function PreviaAnuncio() {
  const { r } = useRascunhoVivo();
  const titulo = tituloDaPrevia(r.titulo);
  const linha = linhaPrevia(r.quartos, r.areaM2);
  const local = localPrevia(r.endereco.bairro, r.endereco.cidade, r.endereco.uf);
  const pets = r.regras.pets === true;
  const chips = [r.tipo ? propertyTypeLabel(r.tipo) : null, r.tipo ? "Mobiliado" : null, pets ? "Pet-friendly" : null].filter(Boolean) as string[];
  const total = r.preco != null ? calcularTudoIncluido({ monthlyPrice: r.preco, condoFee: r.condominio, utilitiesMode: "fixed", utilitiesEstimate: r.contas }).total : null;
  const capa = r.fotos[0] ?? null;
  return (
    <section className="rounded-xl border border-line bg-white p-4" aria-label="Prévia do anúncio" data-testid="v2-previa">
      <div className="relative aspect-[4/3] overflow-hidden rounded-lg bg-surface-2">
        {capa ? (
          // eslint-disable-next-line @next/next/no-img-element -- foto do acervo (no assistente real, a foto do dono)
          <img src={capa} alt="Foto de capa do anúncio" className="h-full w-full object-cover" data-testid="v2-previa-foto" />
        ) : (
          <span className="flex h-full flex-col items-center justify-center gap-2 text-sm text-muted" data-testid="v2-previa-sem-foto">
            <ImageIcon className="h-6 w-6" aria-hidden />A foto principal aparece aqui
          </span>
        )}
      </div>
      <p className="mt-4 text-lg font-semibold text-ink" data-testid="v2-previa-titulo">
        {titulo.pendente ? <span className="font-normal text-muted">{titulo.texto}</span> : titulo.texto}
      </p>
      {linha && <p className="mt-1 text-sm text-muted">{linha}</p>}
      {total != null && (
        <p className="mt-2 text-base font-semibold text-ink" data-testid="v2-previa-preco">
          {formatBRL(total)}/mês total
        </p>
      )}
      {chips.length > 0 && (
        <ul className="mt-3 flex flex-wrap gap-2">
          {chips.map((c) => (
            <li key={c} className="rounded-full border border-line px-2 py-1 text-sm text-ink">
              {c}
            </li>
          ))}
        </ul>
      )}
      {local && (
        <p className="mt-3 flex items-center gap-2 text-sm text-ink">
          <MapPin className="h-4 w-4 shrink-0 text-forest" aria-hidden /> {local}
        </p>
      )}
    </section>
  );
}
