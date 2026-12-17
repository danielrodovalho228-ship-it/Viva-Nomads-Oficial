"use server";

/*
  §28/§29 — abrir uma conversa custa UMA ação do servidor. As ações andam em fila, uma de cada vez por cliente (docs:
  server-actions › Sequential dispatch): a visita, a visita de avaliação, a ficha do pet e os cartões da conversa eram
  quatro idas e voltas seguidas. Aqui as quatro leituras correm em paralelo, cada uma com a MESMA função (e as mesmas
  conferências de quem pode ver) de antes; a sessão é confirmada uma vez no pedido (lib/supabase/usuario-por-pedido.ts).
  Falha de uma leitura → só aquela parte vem vazia (o cartão fica escondido, como quando a sua ação falhava sozinha).
*/
import { visitaDaConversa } from "@/lib/data/visitas-video-actions";
import { avaliacaoNaConversa } from "@/lib/vistoria/conversa-actions";
import { resumoFichaPets } from "@/lib/data/pets-candidatura";
import { cartoesDaConversa } from "@/lib/data/cartoes-conversa-actions";

export type LoteDaConversa = {
  visita: Awaited<ReturnType<typeof visitaDaConversa>>;
  avaliacao: Awaited<ReturnType<typeof avaliacaoNaConversa>>;
  pets: Awaited<ReturnType<typeof resumoFichaPets>>;
  cartoes: Awaited<ReturnType<typeof cartoesDaConversa>>;
};

export async function dadosAoAbrirConversa(p: {
  propertyId: string;
  outroId: string;
  /** A visita de avaliação só existe na conversa de um contrato. */
  comAvaliacao: boolean;
  /** Os cartões só na conversa entre proprietário e inquilino. */
  comCartoes: boolean;
}): Promise<LoteDaConversa> {
  const [visita, avaliacao, pets, cartoes] = await Promise.all([
    visitaDaConversa(p.propertyId, p.outroId).catch(() => null),
    p.comAvaliacao ? avaliacaoNaConversa(p.propertyId).catch(() => null) : null,
    resumoFichaPets({ propertyId: p.propertyId, tenantId: p.outroId }).catch(() => null),
    p.comCartoes ? cartoesDaConversa(p.propertyId, p.outroId).catch(() => null) : null,
  ]);
  return { visita, avaliacao, pets, cartoes };
}
