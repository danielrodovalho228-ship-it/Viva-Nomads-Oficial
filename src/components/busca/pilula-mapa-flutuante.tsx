"use client";

import { useEffect, useRef, useState } from "react";
import { Map as IconeMapa } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { pilulaTapaCartao, rotuloPilulaMapa, textoPilulaMapa } from "@/lib/busca/pilula-mapa";

/**
 * E1373 (especificação aprovada do E1358): no celular, com a lista à vista, a pílula "Mapa | N imóveis" flutua no lugar
 * do botão "Lista" (vn-lista-mapa: acima da barra de abas) e abre a vista do mapa. Branca com contorno (mockup busca-card,
 * decisão do Gerente 09/12: a variante "busca" do botão); some no lg, onde o mapa já está ao lado da lista.
 *
 * E1405 (achado do Daniel no uso real): ela não fica por cima do primeiro cartão. Enquanto o cruzar (na carga, num
 * celular, tapava a linha do preço), fica invisível, sem toque e fora da leitura; volta assim que o cartão passa.
 */
export function PilulaMapaFlutuante({ n, onAbrir }: { n: number; onAbrir: () => void }) {
  const ref = useRef<HTMLButtonElement>(null);
  const [escondida, setEscondida] = useState(false);

  useEffect(() => {
    let quadro = 0;
    const medir = () => {
      quadro = 0;
      const el = ref.current;
      if (!el) return;
      const cartao = document.querySelector('[data-testid="card-resultado"]');
      setEscondida(pilulaTapaCartao(cartao ? cartao.getBoundingClientRect() : null, el.getBoundingClientRect()));
    };
    const agendar = () => {
      if (!quadro) quadro = requestAnimationFrame(medir);
    };
    medir();
    window.addEventListener("scroll", agendar, { passive: true });
    window.addEventListener("resize", agendar);
    return () => {
      window.removeEventListener("scroll", agendar);
      window.removeEventListener("resize", agendar);
      if (quadro) cancelAnimationFrame(quadro);
    };
  }, [n]);

  return (
    <Button
      ref={ref}
      type="button"
      variant="busca"
      onClick={onAbrir}
      aria-label={rotuloPilulaMapa(n)}
      aria-hidden={escondida || undefined}
      tabIndex={escondida ? -1 : undefined}
      className={cn(
        "vn-lista-mapa fixed left-1/2 z-30 -translate-x-1/2 gap-2 whitespace-nowrap font-semibold shadow-flutuante lg:hidden",
        escondida && "invisible pointer-events-none"
      )}
      data-testid="pilula-mapa-flutuante"
      data-escondida={escondida ? "1" : "0"}
    >
      <IconeMapa className="h-4 w-4" aria-hidden />
      <span>Mapa</span>
      <span aria-hidden="true" data-testid="pilula-mapa-divisoria" className="h-4 w-px bg-line" />
      <span data-testid="pilula-mapa-contagem" className="tabular-nums">{textoPilulaMapa(n)}</span>
    </Button>
  );
}
