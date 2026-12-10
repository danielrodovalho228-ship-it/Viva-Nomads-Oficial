"use client";

import { Check } from "lucide-react";
import { useSelecaoComparar } from "@/components/busca/selecao-comparar";
import { cn } from "@/lib/utils";

/**
 * E1389 (decisão do Gerente, 10/12; mockups aprovados pelo Daniel às 09:29, 09:45 e 09:52): o "Comparar" do cartão novo é
 * uma pílula compacta SOBRE a foto, no canto inferior esquerdo — não acrescenta linha ao corpo do cartão e não toca no
 * nível (canto superior esquerdo) nem no coração (canto superior direito). Desmarcada: branca translúcida, "Comparar";
 * marcada: cheia na cor da Viva, com visto, "A comparar". O alvo de toque tem 44 px de altura (o botão), a pílula é menor.
 * Fica FORA do link do anúncio (botão dentro de link é HTML inválido, como o coração — D12).
 * Veredito da Pista 3 + decisão do Gerente (10/12): a pílula, marcada ou não, NUNCA chega ao centro do cartão, em
 * nenhuma largura. A camada da foto é um contentor (@container): num cartão estreito (abaixo de 18rem — a 1280 o cartão
 * tem ~194 px) a pílula fica compacta e, marcada, mostra só o visto (o "A comparar" fica para o leitor de ecrã); a partir
 * de 18rem, a pílula inteira. O botão não tem folga à direita: o alvo acaba onde a pílula acaba.
 */
export function PilulaCompararFoto({ propertyId }: { propertyId: string }) {
  const comparar = useSelecaoComparar();
  const marcado = comparar.ids.includes(propertyId);
  return (
    <button
      type="button"
      aria-pressed={marcado}
      onClick={() => comparar.alternar(propertyId)}
      className="pointer-events-auto absolute bottom-0 left-0 flex min-h-11 min-w-11 items-center pl-2 pr-12 outline-none focus-visible:ring-2 focus-visible:ring-forest"
      data-testid="marcar-comparar"
    >
      <span
        className={cn(
          "inline-flex items-center gap-1 rounded-full border px-2 py-1 text-xs font-semibold leading-4 @2xs:px-3",
          marcado ? "border-forest bg-forest text-white" : "border-white/70 bg-white/90 text-ink",
        )}
        data-testid="pilula-comparar"
      >
        {marcado && <Check className="h-3.5 w-3.5 shrink-0" aria-hidden />}
        {marcado ? <span className="sr-only @2xs:not-sr-only">A comparar</span> : "Comparar"}
      </span>
    </button>
  );
}
