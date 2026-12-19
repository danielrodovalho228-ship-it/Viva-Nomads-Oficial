/*
  Mensagens, fatia 1 (telas 1 e 8 do mockup de 17/12; cura MS-2 da Pista 4): a miniatura de cada item da lista.
  "foto": a capa do imóvel (ou a do parceiro), se carregou. "casa": a conversa de um imóvel ou de um pedido sem foto, ou com
  a foto partida — o bloco de cor com a casa. "avatar": a conversa sem imóvel (a equipe da Viva), com a foto da pessoa.
*/
export type Miniatura = "foto" | "casa" | "avatar";

export function miniaturaDoItem(c: { foto?: string; propertyId?: string; pedidoParceiroId?: string }, fotoPartida: boolean): Miniatura {
  if (c.foto && !fotoPartida) return "foto";
  return c.propertyId || c.pedidoParceiroId ? "casa" : "avatar";
}
