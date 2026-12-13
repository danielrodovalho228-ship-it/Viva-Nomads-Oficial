"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Panel } from "@/components/dashboard/primitives";
import { Button } from "@/components/ui/button";
import type { InteressadoParaProposta } from "@/lib/data/propostas-actions";

/**
 * "Para qual interessado?" (prompt 17): o orçamento só nasce de um interessado real, sem proposta em andamento. A mesma
 * peça em /dashboard/orcamentos ("Nova proposta") e na ferramenta Orçamentos ("Novo orçamento", E1474).
 */
export function EscolherInteressado({ livres, className = "mb-4" }: { livres: InteressadoParaProposta[]; className?: string }) {
  const router = useRouter();
  const [escolhido, setEscolhido] = useState("");
  return (
    <Panel title="Para qual interessado?" className={className} data-testid="escolher-interessado">
      {livres.length === 0 ? (
        <p className="text-sm text-muted">
          Nenhum interessado sem proposta em andamento. Os interessados chegam em{" "}
          <Link href="/dashboard/leads" className="font-medium text-forest underline">
            Interessados
          </Link>
          .
        </p>
      ) : (
        <form
          className="flex flex-col gap-3 sm:flex-row sm:items-end"
          onSubmit={(e) => {
            e.preventDefault();
            if (escolhido) router.push(`/dashboard/orcamentos/nova?interessado=${escolhido}`);
          }}
        >
          <label className="block min-w-0 flex-1">
            <span className="mb-2 block text-sm font-medium text-ink">Interessado</span>
            <select value={escolhido} onChange={(e) => setEscolhido(e.target.value)} className="input" data-testid="interessado-select" required>
              <option value="">Selecione</option>
              {livres.map((i) => (
                <option key={i.leadId} value={i.leadId}>
                  {i.nome} · {i.imovel.titulo}
                </option>
              ))}
            </select>
          </label>
          <Button type="submit" disabled={!escolhido}>
            Montar proposta
          </Button>
        </form>
      )}
    </Panel>
  );
}
