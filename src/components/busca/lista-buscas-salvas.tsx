"use client";

import { useState } from "react";
import Link from "@/components/ui/link";
import { Bell, BellOff, Heart, Trash2 } from "lucide-react";
import { Panel } from "@/components/dashboard/primitives";
import { VazioBuscasSalvas } from "@/components/busca/vazio-buscas-salvas";
import { apagarBuscaSalva, definirAlertaBusca, type BuscaSalva } from "@/lib/data/buscas-salvas-actions";
import { explicaAlertaBusca } from "@/lib/busca/buscas-salvas";

/** Buscas salvas da pessoa (ordem d15ef6bf): abrir de novo ou apagar. */
export function ListaBuscasSalvas({ inicial }: { inicial: BuscaSalva[] }) {
  const [buscas, setBuscas] = useState(inicial);
  const [erro, setErro] = useState<string | null>(null);

  async function apagar(id: string) {
    setErro(null);
    const r = await apagarBuscaSalva(id).catch(() => ({ ok: false as const, error: "Sem conexão. Tente de novo." }));
    if (!r.ok) return setErro(r.error);
    setBuscas((b) => b.filter((x) => x.id !== id));
  }

  async function alternarAlerta(b: BuscaSalva) {
    setErro(null);
    const r = await definirAlertaBusca(b.id, !b.alertaAtivo).catch(() => ({ ok: false as const, error: "Sem conexão. Tente de novo." }));
    if (!r.ok) return setErro(r.error);
    setBuscas((l) => l.map((x) => (x.id === b.id ? { ...x, alertaAtivo: r.ativo } : x)));
  }

  // E1393: apagou a última — o vazio com o desenho, sem esperar a página ser redesenhada pelo servidor.
  if (buscas.length === 0) return <VazioBuscasSalvas />;
  return (
    <div className="grid gap-3" data-testid="buscas-salvas">
      {erro && (
        <p role="alert" className="text-sm text-red-600">
          {erro}
        </p>
      )}
      {buscas.map((b) => {
        const explica = explicaAlertaBusca(b.alertaAtivo);
        return (
          <Panel key={b.id} className="flex flex-wrap items-center justify-between gap-3" data-testid="busca-salva-item">
            <Link href={`/buscar${b.parametros ? `?${b.parametros}` : ""}`} className="flex min-w-0 items-center gap-2 font-medium text-ink underline-offset-4 hover:underline">
              <Heart className="h-4 w-4 shrink-0 fill-forest text-forest" aria-hidden />
              <span className="break-words">{b.resumo}</span>
            </Link>
            <button
              type="button"
              onClick={() => void alternarAlerta(b)}
              aria-pressed={b.alertaAtivo}
              data-testid="alerta-busca-botao"
              aria-label={`${b.alertaAtivo ? "Desligar" : "Ligar"} o alerta por e-mail da busca ${b.resumo}`}
              className="inline-flex min-h-11 items-center gap-2 rounded-full border border-line px-3 py-2 text-sm font-medium text-ink aria-pressed:border-ink aria-pressed:bg-ink aria-pressed:text-white"
            >
              {b.alertaAtivo ? <Bell className="h-4 w-4" aria-hidden /> : <BellOff className="h-4 w-4" aria-hidden />}
              {b.alertaAtivo ? "Alerta ligado" : "Alerta desligado"}
            </button>
            <button
              type="button"
              onClick={() => void apagar(b.id)}
              aria-label={`Apagar a busca ${b.resumo}`}
              className="inline-flex min-h-11 items-center gap-2 text-sm text-red-600 underline underline-offset-4 hover:text-red-700"
            >
              <Trash2 className="h-4 w-4" aria-hidden /> Apagar
            </button>
            {explica && (
              <p data-testid="alerta-busca-explica" className="w-full text-sm text-muted">
                {explica}
              </p>
            )}
          </Panel>
        );
      })}
    </div>
  );
}
