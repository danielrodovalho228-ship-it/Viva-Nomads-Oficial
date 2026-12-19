/*
  E1487, emenda variante A (decisão do Daniel de 15/12), ponto 6: as Mensagens e o sino mostram TUDO, com o papel de cada
  item; tocar num item abre-o no modo certo. PURO (node --test). O papel de uma conversa sai de mensagens-filtros.ts
  (papelDaConversa); o de um aviso, do campo `papel` do aviso (lib/notifications/sino.ts). Itens sem papel (suporte,
  parceiros, avisos gerais) não mudam o modo.
*/
import { FILTROS, type PapelConversa } from "../mensagens-filtros.ts";

export type PapelDoItem = PapelConversa | "morador";

/** O modo em que um item abre: o do papel da pessoa nele; sem papel de morador ou de dono, nenhum (fica o atual). */
export function modoDoItem(papel: PapelDoItem | null | undefined): "tenant" | "owner" | null {
  if (papel === "inquilino" || papel === "morador") return "tenant";
  if (papel === "proprietario") return "owner";
  return null;
}

/** O nome do papel do item, o mesmo dos chips da caixa ("Como morador", "Como proprietário"…). */
export function rotuloDoPapelDoItem(papel: PapelDoItem | null | undefined): string | null {
  // Mensagens, fatia 1 (tela 8): a conversa com a equipe da Viva não tem chip, mas o item diz "Suporte".
  if (papel === "suporte") return "Suporte";
  const id = papel === "morador" ? "inquilino" : papel;
  return FILTROS.find((f) => f.id === id)?.rotulo ?? null;
}

/**
 * A troca que o toque pede: o modo do item, quando é outro que o atual e a conta tem esse papel; senão, nenhuma.
 */
export function trocaAoAbrir(p: { papel: PapelDoItem | null | undefined; modoAtual: "tenant" | "owner"; isOwner: boolean }): "tenant" | "owner" | null {
  const alvo = modoDoItem(p.papel);
  if (!alvo || alvo === p.modoAtual) return null;
  if (alvo === "owner" && !p.isOwner) return null;
  return alvo;
}
