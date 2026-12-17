"use client";

import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { Panel } from "@/components/dashboard/primitives";
import { useContadoresIniciais } from "@/components/painel/contadores-iniciais";
import { secoesDaInicialAdmin } from "@/config/menu-admin";

/**
 * Ordem 2397, item 3: as seções de gestão na página inicial do admin, abaixo do computador (a barra lateral só
 * aparece a partir de lg; no app o cabeçalho não tem o ☰). A lista sai da barra (fonte única): mesmos nomes, mesma
 * ordem, e a observadora da QA vê só o que a barra dela mostra.
 */
export function SecoesDaGestao() {
  const observadorQa = useContadoresIniciais()?.observadorQa ?? false;
  const secoes = secoesDaInicialAdmin({ observadorQa });
  return (
    <Panel title="Seções de gestão" className="mt-6 lg:hidden" data-testid="admin-secoes">
      <div className="space-y-6">
        {secoes.map((g) => (
          <section key={g.id} aria-labelledby={`secao-${g.id}`} data-testid="admin-secao" data-secao={g.id}>
            <h3 id={`secao-${g.id}`} className="text-sm font-semibold text-muted">
              {g.titulo}
            </h3>
            <ul className="mt-1 divide-y divide-line">
              {g.itens.map((i) => (
                <li key={i.id}>
                  <Link href={i.href} className="flex min-h-11 items-center justify-between gap-3 py-2 text-sm font-semibold text-ink" data-testid="admin-secao-link" data-href={i.href}>
                    <span className="min-w-0 break-words">{i.rotulo}</span>
                    <ChevronRight className="h-4 w-4 shrink-0 text-muted" aria-hidden />
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </Panel>
  );
}
