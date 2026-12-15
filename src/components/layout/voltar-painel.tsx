"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { DESTINO_VOLTAR_PAINEL, painelMostraVoltar, ROTULO_VOLTAR_PAINEL, voltarDoFim } from "@/lib/navegacao/voltar-painel";
import { veioDeDentroDoSite } from "@/lib/navegacao/voltar";
import { voltarDaFerramenta } from "@/config/ferramentas-dono";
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
  // E1472 (2): nas ferramentas, o Voltar é um link de verdade para a página que anuncia (Todas as ferramentas; o índice,
  // o Início) — no topo, acima do título, o mesmo destino venha a pessoa de onde vier.
  const destino = voltarDaFerramenta(pathname);
  if (destino) {
    return (
      <Link href={destino} className="mb-2 inline-flex min-h-11 items-center gap-1 text-[14.5px] font-semibold text-[#177245] hover:underline" data-testid="voltar-ferramentas">
        <span aria-hidden>←</span> {ROTULO_VOLTAR_PAINEL}
      </Link>
    );
  }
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
