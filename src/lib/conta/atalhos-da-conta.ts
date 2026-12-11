/*
  E1404 (Daniel, 11/12): sem a barra do topo no celular, o menu do avatar (itensDaConta) muda-se para a tela Conta. A Conta
  já é "Minha conta" e já tem o "Sair" no fim; ficam os atalhos que só o avatar tinha: trocar de modo, Parceiro, Ajuda e
  Painel admin (só equipe).
*/
import type { ItemConta } from "../../config/abas-painel.ts";

export function atalhosDaConta(itens: readonly ItemConta[]): ItemConta[] {
  return itens.filter((i) => i.id !== "conta" && i.id !== "sair");
}
