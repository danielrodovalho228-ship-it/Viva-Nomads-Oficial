"use client";

import { createContext, useContext } from "react";
import type { ContaDoMenu } from "@/lib/menu-unico/menu-unico";

/*
  MU-1 (Pista 4, #4837): a conta que a casca dá ao menu único (os papéis que a conta TEM: imóvel, avaliador…). O seletor
  mostra modoDoMenu desta conta; o Perfil lê o MESMO objeto para mostrar o mesmo modo (a etiqueta e os números).
*/
const Contexto = createContext<ContaDoMenu | null>(null);

export const ProvedorContaDoMenu = Contexto.Provider;

/** A conta do menu da casca; null fora da casca do painel. */
export function useContaDoMenuDaCasca(): ContaDoMenu | null {
  return useContext(Contexto);
}
