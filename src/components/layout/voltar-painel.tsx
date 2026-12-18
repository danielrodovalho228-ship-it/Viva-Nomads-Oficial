"use client";

import Link from "@/components/ui/link";
import { usePathname, useRouter } from "next/navigation";
import { DESTINO_VOLTAR_PAINEL, painelMostraVoltar, ROTULO_VOLTAR_PAINEL, voltarDoFim } from "@/lib/navegacao/voltar-painel";
import { veioDeDentroDoSite } from "@/lib/navegacao/voltar";
import { cn } from "@/lib/utils";

/**
 * E720 — o "← Voltar" padrão das telas internas do painel (celular e computador, mesma posição: topo do conteúdo).
 * Volta para onde a pessoa estava; aberta direto, para o início do painel. Mesmo visual do VoltarLista (E176).
 * MU-10: nas telas do fim (15 a 18 e a 6), 13,5 px e a cor do mockup (#0A5C63); o peso fica o 600 da casa.
 */
export function VoltarPainel() {
  const pathname = usePathname();
  const router = useRouter();
  if (!painelMostraVoltar(pathname)) return null;
  return (
    <Link
      href={DESTINO_VOLTAR_PAINEL}
      onClick={(e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
        if (veioDeDentroDoSite(document.referrer, window.location.origin, window.history.length)) {
          e.preventDefault();
          router.back();
        }
      }}
      className={cn("mb-2 inline-flex min-h-11 items-center gap-1 font-semibold hover:underline", voltarDoFim(pathname) ? "text-[13.5px] text-voltar-fim" : "text-sm text-forest")}
      data-testid="voltar-painel"
    >
      <span aria-hidden>←</span> {ROTULO_VOLTAR_PAINEL}
    </Link>
  );
}
