"use client";

import { useEffect, useState } from "react";
import { useAuthStore } from "@/lib/store";
import { resolverModoInicial, setPreferredMode } from "@/lib/data/mode-actions";
import { AVISO_MODO_SEM_PAPEL, avisoJaVisto, chaveDoAvisoSemPapel } from "@/lib/papel/modo-da-entrada";

/**
 * §44 regra 3: o modo guardado sem o papel (Proprietário numa conta sem imóvel) cai para o papel que a conta tem — e a
 * pessoa é avisada, UMA vez. O aviso grava a queda (o modo Morador passa a ser o guardado), por isso não volta noutro
 * aparelho; a chave local cobre a corrida entre o aviso e a gravação. Nunca em silêncio: sem o aviso, o modo não muda.
 */
export function AvisoModoSemPapel() {
  const userId = useAuthStore((s) => s.user?.id);
  const [aberto, setAberto] = useState(false);

  useEffect(() => {
    if (!userId) return;
    let vivo = true;
    resolverModoInicial()
      .then(({ caiu }) => {
        if (!vivo || !caiu) return;
        const chave = chaveDoAvisoSemPapel(userId, "owner");
        let armazenamento: Storage | null = null;
        try {
          armazenamento = window.localStorage;
        } catch {
          /* armazenamento indisponível: avisa e grava na mesma */
        }
        const visto = avisoJaVisto(armazenamento, chave);
        useAuthStore.setState({ activeMode: "tenant" });
        void setPreferredMode("tenant").catch(() => {});
        if (!visto) setAberto(true);
      })
      .catch(() => {});
    return () => {
      vivo = false;
    };
  }, [userId]);

  if (!aberto) return null;
  return (
    <div
      role="status"
      data-testid="aviso-modo-sem-papel"
      className="mx-4 mt-3 flex items-start gap-3 rounded-xl border border-line bg-white p-4 text-sm text-ink sm:mx-auto sm:max-w-2xl"
    >
      <p className="flex-1">{AVISO_MODO_SEM_PAPEL}</p>
      <button type="button" onClick={() => setAberto(false)} className="min-h-11 shrink-0 rounded-full px-3 font-semibold text-forest" data-testid="aviso-modo-sem-papel-ok">
        Entendi
      </button>
    </div>
  );
}
