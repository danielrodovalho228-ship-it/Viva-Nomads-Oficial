"use client";

import { useState } from "react";
import { ListaConversasV29, type ItemDaLista } from "@/components/mensagens/lista-conversas-v29";
import { conversaAberta, conversasDoFiltro, type FiltroV29 } from "@/lib/mensagens/lista-v29";

/**
 * O componente REAL da lista com o estado do filtro. No celular, abrir uma conversa não faz nada no protótipo; no
 * computador (fatia d1), abrir marca a conversa aberta (conversaAberta), como o .conv.sel do mockup.
 */
export function PrototipoLista({ itens, nota, computador = false }: { itens: ItemDaLista[]; nota: string; computador?: boolean }) {
  const [filtro, setFiltro] = useState<FiltroV29>("todas");
  const [pedida, setPedida] = useState<string | null>(null);
  const visiveis = conversasDoFiltro(itens, filtro);
  return (
    <ListaConversasV29
      itens={visiveis}
      filtro={filtro}
      aoFiltrar={setFiltro}
      aoAbrir={setPedida}
      nota={nota}
      computador={computador}
      aberta={computador ? conversaAberta(visiveis, pedida) : null}
    />
  );
}
