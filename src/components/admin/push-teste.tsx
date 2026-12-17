"use client";

import { plural } from "@/lib/plural";
import { useState, useTransition } from "react";
import { enviarPushDeTeste } from "@/lib/data/push-actions";
import { semQuedaDeRede } from "@/lib/erro-de-rede";

export function PushTeste() {
  const [msg, setMsg] = useState<string | null>(null);
  const [pend, iniciar] = useTransition();
  return (
    <div className="flex flex-col gap-2">
      <button
        type="button"
        disabled={pend}
        className="min-h-11 rounded-xl border border-line px-4 text-sm font-semibold disabled:opacity-60"
        onClick={() =>
          iniciar(async () => {
            const r = await semQuedaDeRede(enviarPushDeTeste());
            setMsg(r.ok ? `Enviado para ${r.enviados} ${plural(r.enviados ?? 0, "aparelho", "aparelhos")}.` : (r.erro ?? "Falhou."));
          })
        }
      >
        {pend ? "Enviando…" : "Enviar push de teste para mim"}
      </button>
      <p role="status" aria-live="polite" className="text-sm text-muted">{msg}</p>
    </div>
  );
}
