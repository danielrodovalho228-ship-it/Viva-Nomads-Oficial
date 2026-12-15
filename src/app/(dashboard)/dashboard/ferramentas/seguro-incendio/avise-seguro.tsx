"use client";

import { BellRing, Check } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { AVISE_SEGURO, AVISE_SEGURO_ANOTADO, CHAVE_AVISE_SEGURO } from "@/lib/ferramentas/paginas";
import { gravarLocalStorageBruto, useLocalStorageBruto } from "@/lib/use-client-state";

/** E1478 (tela 20): "Avisem-me quando abrir", contornado e em largura total; depois do toque, a confirmação. */
export function AviseSeguro() {
  const anotado = useLocalStorageBruto(CHAVE_AVISE_SEGURO);
  const [agora, setAgora] = useState(false);
  if (agora || anotado)
    return (
      <p className="mt-4 flex items-center gap-2 rounded-xl bg-sage-100 px-4 py-3 text-sm font-medium text-forest" role="status" data-testid="seguro-incendio-anotado">
        <Check className="h-4 w-4 shrink-0" aria-hidden /> {AVISE_SEGURO_ANOTADO}
      </p>
    );
  return (
    <Button
      type="button"
      variant="secondary"
      className="mt-4 w-full"
      data-testid="seguro-incendio-avise"
      onClick={() => {
        gravarLocalStorageBruto(CHAVE_AVISE_SEGURO, "1");
        setAgora(true);
      }}
    >
      <BellRing className="h-4 w-4" aria-hidden /> {AVISE_SEGURO}
    </Button>
  );
}
