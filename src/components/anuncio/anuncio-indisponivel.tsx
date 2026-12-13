import { ButtonLink } from "@/components/ui/button";
import { TEXTO_ANUNCIO_INDISPONIVEL } from "@/lib/anuncio/visibilidade-publica";

/**
 * Adequação silenciosa (cura): a página direta de um anúncio no ar que a regra única de visibilidade tira do público
 * (abaixo do padrão mínimo). Não é 404: quem chega por um link já partilhado vê que o anúncio existe e segue a busca —
 * só o título e a cidade, sem valores, sem fotografias e sem botão de pedido. O motivo é do dono (no painel).
 */
export function AnuncioIndisponivel({ titulo, cidade }: { titulo: string; cidade: string | null }) {
  const busca = cidade ? `/buscar?cidade=${encodeURIComponent(cidade)}` : "/buscar";
  return (
    <div className="mx-auto max-w-2xl px-4 py-12 sm:px-6" data-testid="anuncio-indisponivel">
      <p className="text-sm font-semibold text-muted">{TEXTO_ANUNCIO_INDISPONIVEL}</p>
      <h1 className="mt-2 font-display text-2xl font-semibold text-ink sm:text-[28px]">{titulo}</h1>
      <p className="mt-3 text-ink/80">
        Este imóvel não está a receber pedidos agora. Quando voltar a estar disponível, aparece de novo na busca{cidade ? ` de ${cidade}` : ""}.
      </p>
      <div className="mt-6">
        <ButtonLink href={busca}>{cidade ? `Ver imóveis em ${cidade}` : "Buscar imóveis"}</ButtonLink>
      </div>
    </div>
  );
}
