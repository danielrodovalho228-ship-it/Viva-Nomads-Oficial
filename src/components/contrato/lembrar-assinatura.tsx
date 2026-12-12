"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { lembrarAssinatura } from "@/lib/data/lembrete-assinatura-actions";
import { TEXTO_LEMBRETE_REGRA } from "@/lib/contrato/telas-contrato";
import { semQuedaDeRede } from "@/lib/erro-de-rede";

/** Proposta e contrato, fatia 2 (tela 13): "Lembrar <nome>" — uma mensagem pronta na conversa, no máximo uma por dia. */
export function LembrarAssinatura({ contratoId, nome, podeAgora }: { contratoId: string; nome: string; podeAgora: boolean }) {
  const router = useRouter();
  const [enviando, setEnviando] = useState(false);
  const [feito, setFeito] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  async function lembrar() {
    setErro(null);
    setEnviando(true);
    const r = await semQuedaDeRede(lembrarAssinatura(contratoId));
    setEnviando(false);
    if (!r.ok) return setErro(r.error);
    setFeito(true);
    router.refresh();
  }
  return (
    <div className="mt-3" data-testid="contrato-lembrete">
      <Button type="button" onClick={lembrar} disabled={enviando || feito || !podeAgora} data-testid="contrato-lembrar">
        Lembrar {nome}
      </Button>
      {feito && (
        <p className="mt-2 text-[13px] text-forest" role="status" data-testid="contrato-lembrete-enviado">
          Lembrete enviado na conversa.
        </p>
      )}
      {erro && (
        <p className="mt-2 text-[13px] text-red-600" role="alert" data-testid="contrato-lembrete-erro">
          {erro}
        </p>
      )}
      <p className="mt-2 text-[12px] text-muted">{TEXTO_LEMBRETE_REGRA}</p>
    </div>
  );
}
