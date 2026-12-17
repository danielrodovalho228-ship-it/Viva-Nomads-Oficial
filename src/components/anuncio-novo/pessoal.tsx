"use client";

/*
  Página nova do anúncio: o que é PESSOAL carrega só no navegador (ordem do coordenador, 17/12). O HTML do servidor é o
  mesmo para todos e vai para cache; aqui entram o favorito, a candidatura e o endereço exato.
*/
import { FavoriteButton } from "@/components/favorite-button";
import { ButtonLink } from "@/components/ui/button";
import { ROTULO_CTA_IMOVEL } from "@/lib/imovel-cta";
import { urlEntrada } from "@/lib/auth/entrada";
import { useAuthStore } from "@/lib/store";

/** O coração: depende de quem está a ver, por isso não vai no HTML em cache. */
export function FavoritoDoAnuncio({ propertyId }: { propertyId: string }) {
  return <FavoriteButton propertyId={propertyId} />;
}

/**
 * "Pedir para morar". Sem sessão, leva à entrada e volta ao anúncio. Com sessão, a candidatura em etapas entra na fatia 2
 * (a mesma de hoje, tirada da página antiga); até lá o botão abre o anúncio pela página de hoje.
 */
export function CandidaturaDoAnuncio({ propertyId, exemplo, className }: { propertyId: string; exemplo: boolean; className?: string }) {
  const usuario = useAuthStore((s) => s.user);
  const authChecked = useAuthStore((s) => s.authChecked);
  if (exemplo) return null;
  const aqui = `/imoveis/${propertyId}`;
  const href = authChecked && !usuario ? urlEntrada("candidatura", aqui) : `${aqui}#candidatura`;
  return (
    <ButtonLink href={href} className={className} data-testid="anuncio-novo-cta">
      {ROTULO_CTA_IMOVEL}
    </ButtonLink>
  );
}

/**
 * O endereço exato pela regra do A21 (contrato assinado, ou visita presencial confirmada até 3 horas depois da hora
 * marcada). Ainda não há função que o devolva a quem está a ver o anúncio: pedido à Code 2 (continuação). Até lá, nada
 * aparece além da frase do A21 que a secção Localização já mostra.
 */
export function EnderecoExatoDoAnuncio({ propertyId }: { propertyId: string }) {
  void propertyId;
  return null;
}
