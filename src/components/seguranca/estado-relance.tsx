"use client";

import { useEffect, useState } from "react";
import { Panel } from "@/components/dashboard/primitives";
import { SkeletonLinhas } from "@/components/ui/skeleton";
import { createClient } from "@/lib/supabase/client";
import { minhasSessoes } from "@/lib/data/sessoes-actions";
import { duasEtapasDe, emailConfirmadoDe, estadoDeRelance, outrasSessoesDe, TITULO_RELANCE, type EntradaRelance } from "@/lib/seguranca/estado-relance";

/**
 * Segurança F1c — o topo de Conta › Segurança: o estado de relance (e-mail, duas etapas, sessões abertas), cada linha
 * com o caminho para a seção. Nada aparece antes de chegar a leitura do e-mail (sem estado que pisca).
 */
export function EstadoDeRelance() {
  const [entrada, setEntrada] = useState<EntradaRelance | null>(null);

  useEffect(() => {
    let vivo = true;
    const sb = createClient();
    void (async () => {
      const [u, f, s] = await Promise.allSettled([
        sb ? sb.auth.getUser() : Promise.reject(new Error("sem cliente")),
        sb ? sb.auth.mfa.listFactors() : Promise.reject(new Error("sem cliente")),
        minhasSessoes(),
      ]);
      if (!vivo) return;
      // Pista 3 (#4717): leituras puras; sem leitura, null (não afirma).
      setEntrada({ emailOk: emailConfirmadoDe(u), duasEtapas: duasEtapasDe(f), outrasSessoes: outrasSessoesDe(s) });
    })();
    return () => {
      vivo = false;
    };
  }, []);

  // E1490: a carga não escreve "Carregando…" (t361 C6); um bloco sem texto no lugar das três linhas.
  if (!entrada)
    return (
      <Panel title={TITULO_RELANCE} data-testid="estado-relance" aria-busy>
        <SkeletonLinhas linhas={3} />
      </Panel>
    );

  const e = estadoDeRelance(entrada);
  return (
    <Panel title={TITULO_RELANCE} data-testid="estado-relance" data-nivel={e.nivel}>
      <p className={e.nivel === "ok" ? "text-base font-semibold text-forest" : "text-base font-semibold text-amber-900"} data-testid="relance-titulo">
        {e.titulo}
      </p>
      <ul className="mt-3 divide-y divide-line">
        {e.linhas.map((l) => (
          <li key={l.chave} className="flex flex-wrap items-center justify-between gap-2 py-3" data-testid={`relance-${l.chave}`}>
            <span className="text-base text-ink">{l.rotulo}</span>
            {l.href ? (
              <a href={l.href} className={`text-sm font-semibold underline underline-offset-4 ${l.ok === false ? "text-amber-900" : "text-ink"}`}>
                {l.valor}
              </a>
            ) : (
              <span className={`text-sm font-semibold ${l.ok === false ? "text-amber-900" : "text-ink"}`}>{l.valor}</span>
            )}
          </li>
        ))}
      </ul>
    </Panel>
  );
}
