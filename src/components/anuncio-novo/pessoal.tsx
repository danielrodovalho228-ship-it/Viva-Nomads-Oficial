"use client";

/*
  Página nova do anúncio: o que é PESSOAL carrega só no navegador (ordem do coordenador, 17/12). O HTML do servidor é o
  mesmo para todos e vai para cache; aqui entram o favorito, a candidatura e o endereço exato.
*/
import { FavoriteButton } from "@/components/favorite-button";
import { Button } from "@/components/ui/button";
import { ROTULO_CTA_IMOVEL } from "@/lib/imovel-cta";
import { useReserva } from "./reserva";

/** O coração: depende de quem está a ver, por isso não vai no HTML em cache. */
export function FavoritoDoAnuncio({ propertyId }: { propertyId: string }) {
  return <FavoriteButton propertyId={propertyId} />;
}

/**
 * "Pedir para morar": abre a candidatura em etapas da página de hoje (a janela da peça do pedido). Sem sessão, o envio leva
 * à entrada e volta ao anúncio, como hoje. No anúncio de exemplo não há botão (a faixa de exemplo explica).
 */
export function CandidaturaDoAnuncio({ exemplo, className }: { exemplo: boolean; className?: string }) {
  const { pedido, bloqueado } = useReserva();
  if (exemplo) return null;
  return (
    <Button variant="primary" size="lg" className={className} onClick={pedido.abrirSolicitacao} disabled={pedido.pending !== null || bloqueado} data-testid="anuncio-novo-cta">
      {pedido.pending === "candidatura" ? "Enviando..." : ROTULO_CTA_IMOVEL}
    </Button>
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
