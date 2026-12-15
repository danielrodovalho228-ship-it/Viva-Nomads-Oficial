"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { EscolherInteressado } from "@/components/propostas/escolher-interessado";
import type { InteressadoParaProposta } from "@/lib/data/propostas-actions";
import { CTA_ORCAMENTOS } from "@/lib/ferramentas/orcamentos-tela";

/** E1474: "Novo orçamento" em largura total no fim da tela 14; abre o mesmo "Para qual interessado?" de Orçamentos. */
export function NovoOrcamento({ livres }: { livres: InteressadoParaProposta[] }) {
  const [aberto, setAberto] = useState(false);
  return (
    <div className="mt-4 space-y-3">
      {aberto && <EscolherInteressado livres={livres} className="" />}
      <Button variant="primary" className="w-full" data-testid="novo-orcamento" aria-expanded={aberto} onClick={() => setAberto((v) => !v)}>
        {CTA_ORCAMENTOS}
      </Button>
    </div>
  );
}
