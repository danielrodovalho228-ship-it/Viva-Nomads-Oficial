"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { emitirEncPendente } from "@/lib/data/estadia-actions";
import { Button } from "@/components/ui/button";
import { semQuedaDeRede } from "@/lib/erro-de-rede";

/**
 * E1288 (ORDEM-DUET 1690): o botão "Emitir o ENC" da linha "Contrato encerrado sem ENC" da Central. Emite o ENC que falta e
 * fecha a conferência de saída aberta, cada passo em separado. Fica desativado enquanto corre (L2: sem índice único por
 * referência, a ação lê antes de emitir). Sem texto novo: a falha mostra a frase que a ação devolve.
 */
export function EmitirEncPendente({ contratoId }: { contratoId: string }) {
  const [erro, setErro] = useState<string | null>(null);
  const [pendente, start] = useTransition();
  const router = useRouter();
  return (
    <div className="mt-2 space-y-2" data-testid="emitir-enc-pendente">
      <Button
        type="button"
        variant="secondary"
        size="sm"
        disabled={pendente}
        aria-busy={pendente}
        onClick={() =>
          start(async () => {
            const r = await semQuedaDeRede(emitirEncPendente(contratoId));
            setErro(r.ok ? null : r.erro);
            router.refresh();
          })
        }
      >
        Emitir o ENC
      </Button>
      {erro && (
        <p role="alert" className="text-sm text-red-600" data-testid="emitir-enc-pendente-erro">
          {erro}
        </p>
      )}
    </div>
  );
}
