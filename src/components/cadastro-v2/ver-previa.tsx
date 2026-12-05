"use client";

import { useState, type ReactNode } from "react";
import { Eye } from "lucide-react";
import { BottomSheet } from "@/components/ui/bottom-sheet";
import { VER_PREVIA } from "@/lib/prototipos/cadastro/textos";

/** Cadastro v2 (E1328) — no telemóvel, "Ver prévia" abre a prévia do anúncio numa folha (a folha da casa, BottomSheet). */
export function VerPrevia({ children }: { children: ReactNode }) {
  const [aberta, setAberta] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => setAberta(true)}
        className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg border border-ink bg-white px-4 text-sm font-semibold text-ink active:bg-surface-2"
        data-testid="v2-ver-previa"
      >
        <Eye className="h-4 w-4" aria-hidden /> {VER_PREVIA}
      </button>
      <BottomSheet open={aberta} onClose={() => setAberta(false)} title={VER_PREVIA} testId="v2-folha-previa">
        {children}
      </BottomSheet>
    </>
  );
}
