/*
  §29, fatia 1 — os dados de ensaio do protótipo (/laboratorio/prototipos/checkin/1), os do mockup: a casa do Tibery,
  entrada em 10/12 às 14:00, o endereço da Rua das Palmeiras e a vistoria de entrada a decorrer. O "Como entrar" é o
  texto que o proprietário escreveria (o mockup promete um código "no dia da entrada", que a casa não garante). A rota do
  laboratório, as capturas (t2496) e a fidelidade (t2495) leem daqui. PURO.
*/
import type { EntradaChegada } from "./chegada-tela.ts";

export const ENSAIO_TELA1: EntradaChegada = {
  contratoId: "00000000-0000-4000-8000-000000000000",
  papel: "inquilino",
  status: "ativo",
  assinadoPorAmbos: true,
  imovelTitulo: "Casa 3 quartos, Tibery",
  inicio: "2026-12-10",
  horaEntrada: "14:00",
  endereco: {
    texto: "Rua das Palmeiras, 1234 · Tibery, Uberlândia (MG)",
    mapa: "https://www.google.com/maps/search/?api=1&query=Rua%20das%20Palmeiras%2C%201234%2C%20Tibery%2C%20Uberl%C3%A2ndia%20MG",
  },
  instrucoes: { liberadas: true, texto: "", comoEntrar: "Fechadura com código. O código está com o proprietário e chega pelas Mensagens." },
  prazoEntradaEm: "2026-12-12T17:00:00Z",
};

/** O agora do ensaio: o dia da entrada, dentro do prazo da vistoria. */
export const AGORA_TELA1 = new Date("2026-12-10T18:00:00Z");
