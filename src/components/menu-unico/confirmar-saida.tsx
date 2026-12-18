"use client";

import Link from "@/components/ui/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { CartaoDoFim, COR_DO_FIM, LETRA_DO_FIM } from "@/components/menu-unico/tela-do-fim";
import { cn } from "@/lib/utils";
import { useAuthStore } from "@/lib/store";
import { sairDaCasca } from "@/lib/sessao/sair-da-casca";
import { veioDeDentroDoSite } from "@/lib/navegacao/voltar";
import { TEXTO_SO_ESTE_APARELHO } from "@/lib/menu-unico/telas-do-fim";

/**
 * E1427 produção — as duas escolhas da tela 18 (Sair). "Ficar na Viva" volta para onde a pessoa estava (ou o Início),
 * sem sair. "Sair" faz a saída de sempre da casca (sairDaCasca: o token de push deste aparelho, a saída de facto do
 * E1321, a store e a página inicial) — só deste aparelho (E391).
 */
export function ConfirmarSaida() {
  const router = useRouter();
  const signOut = useAuthStore((s) => s.signOut);
  const [saindo, setSaindo] = useState(false);
  return (
    <>
      <CartaoDoFim>
        <Link
          href="/dashboard"
          onClick={(e) => {
            if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
            if (veioDeDentroDoSite(document.referrer, window.location.origin, window.history.length)) {
              e.preventDefault();
              router.back();
            }
          }}
          className={cn("mb-2 flex min-h-11 items-center justify-center font-semibold text-forest", LETRA_DO_FIM.texto)}
          data-testid="sair-ficar"
        >
          Ficar na Viva
        </Link>
        <p className={cn(COR_DO_FIM.apoio, LETRA_DO_FIM.texto)}>{TEXTO_SO_ESTE_APARELHO}</p>
      </CartaoDoFim>
      <Button
        type="button"
        variant="fim"
        disabled={saindo}
        onClick={() => {
          setSaindo(true);
          void sairDaCasca(signOut, (href) => router.push(href));
        }}
        className="mt-3 w-full"
        data-testid="sair-confirmar"
      >
        Sair
      </Button>
    </>
  );
}
