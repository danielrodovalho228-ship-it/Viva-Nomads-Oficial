"use client";

import { Map as IconeMapa } from "lucide-react";
import { Button } from "@/components/ui/button";
import { rotuloPilulaMapa, textoPilulaMapa } from "@/lib/busca/pilula-mapa";

/**
 * E1373 (especificação aprovada do E1358): no celular, com a lista à vista, a pílula "Mapa | N imóveis" flutua no lugar
 * do botão "Lista" (vn-lista-mapa: acima da barra de abas) e abre a vista do mapa. Branca com contorno (mockup busca-card,
 * decisão do Gerente 09/12: a variante "busca" do botão); some no lg, onde o mapa já está ao lado da lista.
 */
export function PilulaMapaFlutuante({ n, onAbrir }: { n: number; onAbrir: () => void }) {
  return (
    <Button
      type="button"
      variant="flutuante"
      onClick={onAbrir}
      aria-label={rotuloPilulaMapa(n)}
      className="vn-lista-mapa fixed left-1/2 z-30 -translate-x-1/2 gap-2 whitespace-nowrap font-semibold shadow-flutuante lg:hidden"
      data-testid="pilula-mapa-flutuante"
    >
      <IconeMapa className="h-4 w-4" aria-hidden />
      <span>Mapa</span>
      <span aria-hidden="true" data-testid="pilula-mapa-divisoria" className="h-4 w-px bg-line" />
      <span data-testid="pilula-mapa-contagem" className="tabular-nums">{textoPilulaMapa(n)}</span>
    </Button>
  );
}
