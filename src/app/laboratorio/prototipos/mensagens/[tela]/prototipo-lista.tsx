"use client";

import { useState } from "react";
import { ListaConversasV29, type ItemDaLista } from "@/components/mensagens/lista-conversas-v29";
import { conversasDoFiltro, type FiltroV29 } from "@/lib/mensagens/lista-v29";

/** O componente REAL da lista com o estado do filtro (no protótipo, abrir uma conversa não faz nada). */
export function PrototipoLista({ itens, nota }: { itens: ItemDaLista[]; nota: string }) {
  const [filtro, setFiltro] = useState<FiltroV29>("todas");
  return <ListaConversasV29 itens={conversasDoFiltro(itens, filtro)} filtro={filtro} aoFiltrar={setFiltro} aoAbrir={() => {}} nota={nota} />;
}
