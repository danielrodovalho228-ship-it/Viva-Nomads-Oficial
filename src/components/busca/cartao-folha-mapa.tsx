import Link from "@/components/ui/link";
import type { Property } from "@/lib/types";
import { modeloDoCartao } from "@/lib/cartao-modelo";
import { selosDaFoto } from "@/lib/cartao-selos-foto";
import { linhaLocalizacao } from "@/lib/localizacao";
import { BrandImage } from "@/components/brand-image";
import { PhotoPlaceholder } from "@/components/ui/photo-placeholder";
import { SelosFoto } from "@/components/property/selos-foto";

const ehFoto = (s?: string) => typeof s === "string" && (/^https?:\/\//.test(s) || s.startsWith("/"));

/**
 * F5 (mockup busca-mapa-mobile, 06/12): o cartão da folha por baixo do mapa no celular — foto larga com o selo, título,
 * quartos · banheiros · m², o lugar e o total do mês. Mais baixo que o cartão da lista, para o primeiro caber inteiro
 * por baixo do mapa a 390 × 844 e o segundo espreitar. Preço, aviso e síntese vêm de modeloDoCartao (a fonte única).
 */
export function CartaoFolhaMapa({ property: p, periodMonths }: { property: Property; periodMonths?: number }) {
  const m = modeloDoCartao(p, periodMonths);
  const selos = selosDaFoto({
    precoJusto: !!p.precoJusto,
    pets: !!p.petsAllowed,
    nivel: p.nivel,
    nivelVistoriado: p.nivelVistoriado,
    negocia: !!p.negociacao?.aceita,
  });
  return (
    <Link
      href={`/imoveis/${p.id}`}
      className="flex flex-col gap-3 rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-forest focus-visible:ring-offset-4"
      data-testid="cartao-folha-mapa-link"
    >
      <div className="relative aspect-[3/1] overflow-hidden rounded-xl bg-surface-2">
        {ehFoto(p.photos[0]) ? (
          <BrandImage src={p.photos[0]} alt={p.title} rounded="rounded-none" treat={false} sizes="100vw" className="h-full w-full" />
        ) : (
          <PhotoPlaceholder label={p.photos[0]} className="h-full w-full" />
        )}
        <SelosFoto selos={selos} semCoracao />
      </div>
      <div className="flex flex-col gap-1">
        <p className="line-clamp-1 font-title text-base font-semibold text-ink">{p.title}</p>
        {m.sintese.length > 0 && (
          <p className="line-clamp-1 text-sm text-muted">{m.sintese.map((item) => item.texto).join(" · ")}</p>
        )}
        <p className="line-clamp-1 text-sm text-muted">{linhaLocalizacao(p.neighborhood, p.city, p.state)}</p>
        <p className="line-clamp-1 text-base font-semibold tabular-nums text-ink" data-testid="cartao-folha-mapa-total">
          {m.precoMes}/mês · {m.aviso}
        </p>
      </div>
    </Link>
  );
}
