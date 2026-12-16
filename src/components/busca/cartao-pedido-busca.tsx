import Link from "next/link";
import { buttonClasses } from "@/components/ui/button";
import { TEXTO_CARTAO_PEDIDO, TEXTO_PUBLICAR_PEDIDO, TITULO_CARTAO_PEDIDO } from "@/lib/busca/exemplos-e-pedido";

/**
 * E1417 (Sugestão A do Daniel): o pedido de moradia na busca é este cartão — no fim da lista e, na busca vazia, no topo.
 * Leva ao formulário do pedido já preenchido com a busca (pedidoHref da /buscar).
 */
export function CartaoPedidoBusca({ href, testId, testIdLink }: { href: string; testId: string; testIdLink: string }) {
  return (
    <div className="mt-8 rounded-xl border border-dashed border-forest/40 bg-sage-100 px-6 py-6 text-center" data-testid={testId}>
      <p className="font-title text-base font-semibold text-forest">{TITULO_CARTAO_PEDIDO}</p>
      <p className="mx-auto mt-1 max-w-xs text-sm text-muted">{TEXTO_CARTAO_PEDIDO}</p>
      <Link href={href} className={buttonClasses({ className: "mt-4" })} data-testid={testIdLink}>
        {TEXTO_PUBLICAR_PEDIDO}
      </Link>
    </div>
  );
}
