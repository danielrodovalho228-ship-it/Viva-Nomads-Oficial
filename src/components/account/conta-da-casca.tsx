"use client";

import { createContext, useContext } from "react";
import type { ItemConta } from "@/config/abas-painel";

/**
 * E1404 (Daniel, 11/12): o menu do avatar (itensDaConta) e as suas ações (trocar de modo, sair) vêm da casca do painel, que
 * já os calcula (E1371); a tela Conta lê-os daqui para mostrar os atalhos que o avatar tinha no topo do celular.
 */
export interface ContaDaCasca {
  itens: readonly ItemConta[];
  onAcao: (acao: NonNullable<ItemConta["acao"]>) => void;
}

const Contexto = createContext<ContaDaCasca | null>(null);

export const ProvedorContaDaCasca = Contexto.Provider;

export function useContaDaCasca(): ContaDaCasca | null {
  return useContext(Contexto);
}
