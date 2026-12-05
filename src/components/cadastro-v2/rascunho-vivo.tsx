"use client";

import { createContext, useContext, useState, type ReactNode } from "react";
import type { RascunhoEnsaio } from "@/lib/prototipos/cadastro/fixtures";

/**
 * Cadastro v2 (E1328) — o rascunho "ao vivo" do protótipo: as etapas mudam-no e a prévia acompanha (o título do Passo 7,
 * o valor do Passo 8, o tipo do Passo 1). Começa sempre nos dados de ensaio do estado (fixtures): as capturas são
 * reprodutíveis. Nada é gravado em lado nenhum.
 */
const Contexto = createContext<{ r: RascunhoEnsaio; mudar: (parcial: Partial<RascunhoEnsaio>) => void } | null>(null);

export function RascunhoVivo({ inicial, children }: { inicial: RascunhoEnsaio; children: ReactNode }) {
  const [r, setR] = useState(inicial);
  return <Contexto.Provider value={{ r, mudar: (parcial) => setR((atual) => ({ ...atual, ...parcial })) }}>{children}</Contexto.Provider>;
}

export function useRascunhoVivo() {
  const c = useContext(Contexto);
  if (!c) throw new Error("useRascunhoVivo fora do RascunhoVivo");
  return c;
}
