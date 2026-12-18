import { PrecoComContexto } from "@/components/preco/preco-com-contexto";
import { rotuloPreco } from "@/lib/cartao-preco";
import Link from "@/components/ui/link";
import Image from "next/image";
import { ChevronRight } from "lucide-react";
import { coverPhoto } from "@/lib/media";
import { PhotoPlaceholder } from "@/components/ui/photo-placeholder";
import { isExemplo } from "@/lib/demo-listing";
import { SELO_EXEMPLO } from "@/config/exemplo-proprietarios";

/**
 * Linha de imóvel com MINIATURA da foto de capa (56px, cantos arredondados) +
 * título + preço/mês + seta. Toda a linha é clicável e abre a página do imóvel.
 * Padrão único para as listas de imóveis do painel que não tinham imagem.
 *
 * `demo`: imóveis de demonstração não têm página real (/imoveis/demo-* daria
 * 404) — nesse caso a linha não vira link (some a seta), mas mantém a miniatura.
 */
export function PropertyRow({
  id,
  title,
  monthlyPrice,
  totalMes,
  availableFrom,
  neighborhood,
  photos,
  demo = false,
}: {
  id: string;
  title: string;
  monthlyPrice: number;
  /** Total do mês (calcularTudoIncluido); sem ele, o valor mensal. */
  totalMes?: number;
  minPeriodDays?: number;
  availableFrom?: string;
  neighborhood?: string;
  photos?: string[];
  demo?: boolean;
}) {
  const capa = coverPhoto(id, photos);
  const inner = (
    <>
      {/* E513: sem capa, o espaço sem foto (coverPhoto não inventa mais foto do acervo). */}
      {capa ? (
        <Image src={capa} alt="" width={56} height={56} className="h-14 w-14 shrink-0 rounded-xl object-cover" />
      ) : (
        <PhotoPlaceholder className="h-14 w-14 shrink-0 rounded-xl" />
      )}
      <span className="min-w-0 flex-1">
        {/* Conformidade (31/10): o título em até 2 linhas, como em "Meus imóveis" na mesma tela; antes, a 390, ficava
            "Imóvel mobiliado com home off…". */}
        <span className="line-clamp-2 text-sm font-medium text-ink" data-testid="linha-imovel-titulo">{title}</span>
        {/* Anúncio de exemplo: selo honesto também nas listas do painel. */}
        {isExemplo(id) && (
          <span className="mt-1 inline-flex rounded-full bg-night/85 px-2 py-1 text-[10px] font-semibold text-white">
            {SELO_EXEMPLO}
          </span>
        )}
        {/* E756: esta lista não recebe as limpezas únicas do anúncio: mostra só o total do mês, sem um "em N meses" de regra diferente. */}
        <PrecoComContexto rotulo={rotuloPreco({ mensal: totalMes ?? monthlyPrice, disponivelEm: availableFrom })} destaque="sm" />
        {neighborhood ? <span className="block text-xs text-muted">{neighborhood}</span> : null}
      </span>
      {!demo && <ChevronRight className="h-5 w-5 shrink-0 text-muted" />}
    </>
  );

  if (demo) {
    return <div className="flex items-center gap-3 py-3">{inner}</div>;
  }

  return (
    <Link
      href={`/imoveis/${id}`}
      className="-mx-2 flex items-center gap-3 rounded-xl px-2 py-3 transition-colors hover:bg-surface-2"
    >
      {inner}
    </Link>
  );
}
