"use client";

import { alternarMotivo, MOTIVOS_APAGAR, TITULO_MOTIVO } from "@/lib/conta/motivo-apagar";

/*
  E1352 (E1349-b, ORDEM-DUET-2011) — o motivo opcional, na tela do apagar a conta: 8 botões de um toque. Um toque
  seleciona, outro tira; nada vem selecionado; sem campo de texto. Não é um passo: o apagar segue igual com ou sem motivo.
*/
export function MotivoDaSaida({ valor, aoMudar }: { valor: string | null; aoMudar: (v: string | null) => void }) {
  return (
    <section className="grid gap-3" data-testid="apagar-motivo">
      <h2 className="text-lg font-semibold text-ink">{TITULO_MOTIVO}</h2>
      <div className="flex flex-wrap gap-2">
        {MOTIVOS_APAGAR.map((m) => {
          const sel = valor === m.codigo;
          return (
            <button
              key={m.codigo}
              type="button"
              aria-pressed={sel}
              onClick={() => aoMudar(alternarMotivo(valor, m.codigo))}
              className={`min-h-11 rounded-full border px-4 py-2 text-base ${sel ? "border-forest bg-forest text-white" : "border-line bg-white text-ink"}`}
              data-testid={`apagar-motivo-${m.codigo}`}
            >
              {m.rotulo}
            </button>
          );
        })}
      </div>
    </section>
  );
}
