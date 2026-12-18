"use client";

import { create } from "zustand";

/*
  §67 (decisão do coordenador sobre a mordida do #4893): o que a casca do painel JÁ LEU sobre a conta, para o modo nunca
  se decidir a partir de dados por carregar. `temImovel` = null enquanto os contadores não chegaram (o servidor passou o
  LIMITE_CASCA_MS e a leitura pela rota ainda corre, ou falhou e repete-se). A casca (DashboardShell) escreve; o
  useViewMode lê. Não persiste: cada carga começa sem saber.
*/
export const useLeituraDaCasca = create<{ temImovel: boolean | null }>(() => ({ temImovel: null }));
