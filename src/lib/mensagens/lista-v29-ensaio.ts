/*
  §29, fatia 1 — os dados de ensaio das telas 1 e 8 do mockup mensagens-sequencia-completa-celular-17-12.html (as
  pessoas da estadia da Marina e do Paulo), para o protótipo do laboratório e a prova de fidelidade (t9729). PURO.
*/
import type { ItemDaLista } from "./lista-v29.ts";

/** Tela 1: a lista da moradora (Marina). */
export const ENSAIO_LISTA_MORADORA: ItemDaLista[] = [
  { id: "e1", nome: "Paulo Mendes", tipo: "pergunta", hora: "9:12", imovel: "Casa 3 quartos · Tibery", ultima: "Aceita um casal com um cachorro pequeno?", naoLidas: 1, icone: "casa" },
  { id: "e2", nome: "Ana Paula Ribeiro", tipo: "pedido", hora: "ontem", imovel: "Studio · Centro", ultima: "Perfeito, Ana. Vou pensar hoje e respondo até amanhã.", naoLidas: 0, icone: "predio" },
  { id: "e3", nome: "Roberto Alves", tipo: "estadia", hora: "seg", imovel: "Casa 2 quartos · Santa Mônica", ultima: "A estadia terminou. Obrigado por tudo, Roberto.", naoLidas: 0, icone: "casa" },
];

/** Tela 8: a lista do proprietário (Paulo). */
export const ENSAIO_LISTA_PROPRIETARIO: ItemDaLista[] = [
  { id: "p1", nome: "Marina Costa", tipo: "pergunta", hora: "9:12", imovel: "Casa 3 quartos · Tibery", ultima: "Aceita um casal com um cachorro pequeno?", naoLidas: 1, icone: "casa" },
  { id: "p2", nome: "Diego Santos", tipo: "pedido", hora: "ontem", imovel: "Casa 3 quartos · Tibery", ultima: "Obrigado pela proposta, Paulo. Vou assinar hoje.", naoLidas: 0, icone: "predio" },
  { id: "p3", nome: "Equipe Viva", tipo: "suporte", hora: "seg", imovel: "A sua casa em destaque", ultima: "A vistoria do avaliador ficou marcada para quinta.", naoLidas: 0, icone: "casa" },
];
