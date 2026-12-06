"use server";

import { cadastroFechado } from "@/lib/integracoes";

/**
 * E1308 (ORDEM-1758) — a página de entrada (componente de cliente) pergunta se o cadastro está aberto, para decidir a
 * frase "Com outro e-mail, você cria uma conta nova." junto do botão do Google. A chave CADASTRO_FECHADO só existe no
 * servidor.
 */
export async function cadastroEstaAberto(): Promise<boolean> {
  return !cadastroFechado();
}
