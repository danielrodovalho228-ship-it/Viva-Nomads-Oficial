"use client";

import { useViewMode } from "@/lib/roles";
import { textoDoModo, type TextosDoModo } from "@/lib/painel/textos-por-modo";

/** Frente (c), PR 2: o texto de uma página partilhada, no modo aberto (o mesmo modo do 1º quadro do servidor). */
export function TextoDoModo({ textos }: { textos: TextosDoModo }) {
  const { mode } = useViewMode();
  return <>{textoDoModo(textos, mode)}</>;
}
