"use client";

import { useState } from "react";
import { Panel } from "@/components/dashboard/primitives";
import { CartaoOrdem } from "@/components/manutencao/cartao-ordem";
import type { ServiceOrder } from "@/lib/service-orders";
import type { PapelOrdem } from "@/lib/manutencao-solicitacoes";

/** E1470 F1: a lista dos chamados; cada um abre com o histórico, as fotos e a conversa dentro. */
export function ListaChamados({ ordens, papel }: { ordens: ServiceOrder[]; papel: PapelOrdem }) {
  const [lista, setLista] = useState(ordens);
  if (lista.length === 0) {
    return (
      <Panel className="text-center text-sm text-muted" data-testid="chamados-vazio">
        {papel === "inquilino" ? "Nenhum chamado nesta estadia." : "Nenhum chamado de quem mora nesta estadia."}
      </Panel>
    );
  }
  return (
    <div className="grid gap-3" data-testid="chamados-lista">
      {lista.map((o) => (
        <CartaoOrdem
          key={o.id}
          o={o}
          papel={papel}
          demo={false}
          onAtualizada={(nova) => setLista((l) => l.map((x) => (x.id === nova.id ? { ...nova, numero: x.numero, fotoIds: x.fotoIds, ajudaPedidaPor: nova.ajudaPedidaPor ?? x.ajudaPedidaPor } : x)))}
        />
      ))}
    </div>
  );
}
