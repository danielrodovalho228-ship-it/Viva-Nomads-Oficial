"use client";

import { Button, ButtonLink } from "@/components/ui/button";
import { TEXTOS_ISCA } from "@/lib/anuncio/isca";

/**
 * E1454 fatia 4: o cartão suave ao 3.º anúncio aberto sem sessão. Não é modal, não tapa nada e não esconde o preço:
 * fica no fluxo da página. "Entrar" e "Agora não" têm o mesmo peso; "Agora não" cala-o por 30 dias.
 */
export function CartaoSuave({ href, onFechar }: { href: string; onFechar: () => void }) {
  return (
    <aside aria-label="Entrar na Viva" data-testid="cartao-suave" className="rounded-xl border border-sage-200 bg-sage-100 p-4">
      <p className="text-base font-semibold text-ink">{TEXTOS_ISCA.cartaoTitulo}</p>
      <p className="mt-1 text-sm text-muted">{TEXTOS_ISCA.cartaoTexto}</p>
      <p className="mt-1 text-xs text-muted">{TEXTOS_ISCA.volta}</p>
      <div className="mt-3 flex flex-wrap gap-3">
        <ButtonLink href={href} variant="secondary" size="sm" data-testid="cartao-suave-entrar">
          Entrar
        </ButtonLink>
        <Button type="button" variant="secondary" size="sm" onClick={onFechar} data-testid="cartao-suave-fechar">
          {TEXTOS_ISCA.agoraNao}
        </Button>
      </div>
    </aside>
  );
}
