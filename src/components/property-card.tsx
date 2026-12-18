import Link from "@/components/ui/link";
import { Car, House, Moon, PawPrint, ReceiptText, WashingMachine, Wifi } from "lucide-react";
import type { Property } from "@/lib/types";
import { cn, formatBRL } from "@/lib/utils";
import { modeloDoCartao } from "@/lib/cartao-modelo";
import { chipsDoCartao, type FiltrosDoCartao } from "@/lib/cartao-chips";
import { propertyTypeLabel } from "@/lib/amenities";
import { isExemplo } from "@/lib/demo-listing";
import { PhotoPlaceholder } from "@/components/ui/photo-placeholder";
import { BrandImage } from "@/components/brand-image";
import { FavoriteButton } from "@/components/favorite-button";
import { selosDaFoto } from "@/lib/cartao-selos-foto";
import { SelosFoto } from "@/components/property/selos-foto";
import { MarcaImovel } from "@/components/property/marca-imovel";
import { PilulaCompararFoto } from "@/components/busca/pilula-comparar-foto";
import { linhaLocalizacao } from "@/lib/localizacao";
import { type ChipCartaoId } from "@/lib/cartao-chips";
import { CARTAO_NO_CELULAR, sizesDoMosaico, type CartaoNoCelular } from "@/lib/fotos/sizes-no-celular";

/** Pista 3 (conformidade com o mockup): cada chip é ícone + texto. */
const ICONE_CHIP: Record<ChipCartaoId, React.ComponentType<{ className?: string; "aria-hidden"?: boolean }>> = {
  nota: ReceiptText,
  internet: Wifi,
  silencioso: Moon,
  pets: PawPrint,
  garagem: Car,
  lavar: WashingMachine,
};

const ehFoto = (src: unknown): src is string => typeof src === "string" && (/^https?:\/\//.test(src) || src.startsWith("/"));

/** E454: quantos cartões formam a primeira fileira (4 colunas no computador; 2 no celular). */
export const PRIMEIRA_FILEIRA = 4;


/**
 * E1358 reaberto (decisão do Daniel, 09/12): o cartão novo vale para TODOS os anúncios — sem carrossel, setas nem pontos.
 * 3 fotos ou mais → 1 grande + 2 pequenas empilhadas; 2 fotos → 1 grande + 1 ao lado, na altura toda; 1 foto → a área toda.
 */
function Mosaico({ fotos, alt, prioridade, cartaoNoCelular }: { fotos: string[]; alt: string; prioridade: boolean; cartaoNoCelular: CartaoNoCelular }) {
  const n = Math.min(fotos.length, 3);
  // Desempenho, parte 3 (§28, 17/12): a foto única ocupa o cartão todo; a grande, 2 colunas; as pequenas, 1 — no celular a
  // partir da largura do cartão NESTA superfície (lib/fotos/sizes-no-celular.ts).
  const { unica: SIZES_UNICA, grande: SIZES_GRANDE, pequena: SIZES_PEQUENA } = sizesDoMosaico(cartaoNoCelular);
  const comum = { rounded: "rounded-none", treat: false } as const;
  return (
    <div className="grid h-full w-full grid-cols-3 grid-rows-2 gap-1" data-testid="cartao-mosaico" data-fotos-mosaico={n}>
      <BrandImage
        src={fotos[0]}
        alt={alt}
        {...comum}
        sizes={n === 1 ? SIZES_UNICA : SIZES_GRANDE}
        priority={prioridade}
        className={n === 1 ? "col-span-3 row-span-2 h-full w-full" : "col-span-2 row-span-2 h-full w-full"}
      />
      {n === 2 && <BrandImage src={fotos[1]} alt={`${alt} — foto 2`} {...comum} sizes={SIZES_PEQUENA} className="row-span-2 h-full w-full" />}
      {n === 3 &&
        fotos.slice(1, 3).map((src, i) => (
          <BrandImage key={`${src}-${i}`} src={src} alt={`${alt} — foto ${i + 2}`} {...comum} sizes={SIZES_PEQUENA} className="h-full w-full" />
        ))}
    </div>
  );
}

export function PropertyCard({
  property,
  periodMonths,
  prioridade = false,
  filtrosAtivos,
  cartaoNoCelular = CARTAO_NO_CELULAR.umaColuna,
}: {
  property: Property;
  /** Quando a busca tem período selecionado, o total é o do período. */
  periodMonths?: number;
  /** E454: só o primeiro cartão da busca: a foto principal carrega já e com prioridade alta. */
  prioridade?: boolean;
  /** E1358: os filtros especiais ligados na busca — o chip do mesmo nome acende. */
  filtrosAtivos?: FiltrosDoCartao;
  /** Desempenho, parte 3: a largura do cartão no celular nesta superfície (a grade de uma coluna, de duas, a lista da busca). */
  cartaoNoCelular?: CartaoNoCelular;
}) {
  const fotos = property.photos.filter(ehFoto);
  const exemplo = isExemplo(property);
  // Preço, disponibilidade e especificações SÓ de modeloDoCartao (fonte única, E777/E899). O total é o de
  // totalDoCartao (PR #4420), sem cálculo novo aqui.
  const m = modeloDoCartao(property, periodMonths);
  const t = m.totalCartao;
  const quartosBanheiros = m.sintese.filter((i) => i.chave === "quartos" || i.chave === "banheiros").map((i) => i.texto);
  const chips = chipsDoCartao(property, filtrosAtivos);
  // E1358: sobre a foto SÓ o nível e o coração — e a pílula Comparar (excepção nomeada E1389, decisão do Gerente de 10/12).
  const selos = selosDaFoto({ nivel: property.nivel, nivelVistoriado: property.nivelVistoriado });
  const tipo = property.propertyType ? propertyTypeLabel(property.propertyType) : null;
  const local = linhaLocalizacao(property.neighborhood, property.city, property.state);

  return (
    // E1358 (padrão Furnished Finder, cores da Viva). Ordem FIXA: fotos (mosaico) → "Anúncio de exemplo" (só nos de
    // exemplo) → tipo · local → título (1 linha) → "Livre a partir de" → total a negrito com quartos/banheiros à direita
    // → chips de ícone + texto (até 4). Pista 3 (conformidade com busca-card-ff-mobile/desktop.webp): o cartão é uma caixa
    // branca de cantos redondos, com a borda da casa no lugar da sombra do mockup (Prompt 45: sem sombra em src/); tem a
    // própria altura (não estica à da fila).
    // O coração fica FORA do <a> (botão dentro de link é HTML inválido): D12.
    // E1389 (decisão do Gerente, 10/12): a pílula "Comparar" sobre a foto, canto inferior esquerdo — fora do <a>, como o coração.
    <div className="group relative min-w-0 rounded-xl border border-line bg-white p-3" data-testid="cartao-imovel">
      <Link
        href={`/imoveis/${property.id}`}
        className="flex flex-col gap-3 rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-forest focus-visible:ring-offset-4"
      >
        <div className="relative aspect-[4/3] overflow-hidden rounded-xl bg-surface-2" data-testid="cartao-foto">
          {fotos.length > 0 ? (
            <Mosaico fotos={fotos} alt={property.title} prioridade={prioridade} cartaoNoCelular={cartaoNoCelular} />
          ) : (
            <PhotoPlaceholder label={property.photos[0]} className="h-full w-full" />
          )}
          <SelosFoto selos={selos} />
        </div>

        <div className="flex flex-col gap-1" data-testid="cartao-texto">
          {exemplo && (
            <span className="text-xs leading-5 text-apoio" data-testid="cartao-selo-exemplo">
              Anúncio de exemplo
            </span>
          )}

          <p className="flex min-w-0 items-center gap-2 truncate text-sm text-muted" data-testid="cartao-tipo-local">
            <House className="h-4 w-4 shrink-0" aria-hidden />
            <span className="truncate">{tipo && local ? `${tipo} em ${local}` : tipo || local}</span>
          </p>

          <h3 className="truncate font-title text-base font-semibold leading-snug text-ink" data-testid="cartao-titulo">
            {property.title}
          </h3>

          {m.disponivel && (
            <p className="text-sm tabular-nums text-muted" data-testid="cartao-disponivel">
              {m.disponivel}
            </p>
          )}

          {/* Total e quartos/banheiros lado a lado; no cartão estreito, quartos/banheiros descem inteiros (sem cruzar). */}
          <div className="flex flex-wrap items-baseline justify-between gap-x-2" data-testid="cartao-preco">
            <p className="tabular-nums">
              <strong className="font-title text-lg font-semibold text-forest" data-testid="cartao-preco-total">
                {formatBRL(t.valor)}
              </strong>{" "}
              {/* Texto aprovado pelo coordenador (08/12): "por 1 mês" / "por N meses" e " aprox." sempre que o total é aproximado. */}
              <span className="text-xs text-muted" data-testid="cartao-preco-rotulo">
                {t.meses === 1 ? "por 1 mês" : `por ${t.meses} meses`}
                {t.aprox ? " aprox." : ""}
              </span>
            </p>
            {quartosBanheiros.length > 0 && (
              <span className="shrink-0 text-sm text-muted" data-testid="cartao-quartos-banheiros">
                {quartosBanheiros.join(" · ")}
              </span>
            )}
          </div>

          {chips.length > 0 && (
            <ul className="mt-1 flex flex-wrap gap-2" data-testid="cartao-chips">
              {chips.map((c) => (
                <li
                  key={c.id}
                  className={cn(
                    "inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs leading-4",
                    c.ativo ? "bg-forest text-white" : "bg-surface-2 text-ink",
                  )}
                  data-chip={c.id}
                  data-ativo={c.ativo ? "true" : "false"}
                >
                  {(() => {
                    const Icone = ICONE_CHIP[c.id];
                    return <Icone className="h-3.5 w-3.5 shrink-0" aria-hidden />;
                  })()}
                  {c.texto}
                </li>
              ))}
            </ul>
          )}

          {/* E643: "Visto" / "Você já contatou" (usuário logado), fora da foto. */}
          <MarcaImovel propertyId={property.id} />
        </div>
      </Link>
      <div className="absolute right-6 top-6 z-10">
        <FavoriteButton propertyId={property.id} />
      </div>
      {/* A altura da foto (4:3) vem do pb-[75%], não de aspect-ratio: a varredura lê "aspect-ratio 4/3 sem imagem" como foto vazia. */}
      <div className="pointer-events-none absolute inset-x-3 top-3 z-10 @container" data-testid="cartao-comparar-area">
        <div className="relative w-full pb-[75%]">
          <PilulaCompararFoto propertyId={property.id} />
        </div>
      </div>
    </div>
  );
}
