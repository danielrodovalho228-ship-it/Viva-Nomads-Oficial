/*
  Check-in, tela 6 — os dados de ensaio do protótipo (/laboratorio/prototipos/checkin/6), a conta do mockup: caução de
  R$ 4.100, a pintura da parede da sala (R$ 350, com as duas fotos), R$ 3.750 a devolver, a devolução confirmada pelo
  morador e o termo emitido. A rota do laboratório e as capturas (t2488) leem daqui. PURO.
*/
import type { EntradaAcerto } from "./acerto-de-saida.ts";

export const ENSAIO_TELA6: EntradaAcerto = {
  contratoId: "00000000-0000-4000-8000-000000000000",
  papel: "morador",
  duracaoMeses: 4,
  encerradaEm: "2027-04-10",
  vistoriaSaida: "aceita",
  conta: { caucao: 4100, valorDevido: 3750, itens: [{ descricao: "Pintura da parede da sala", comodo: "Sala", valor: 350, status: "aceito", comFotos: true }] },
  acertos: [{ status: "desconto_confirmado", via: null, valorDevolvido: 3750 }],
  termoId: "00000000-0000-4000-8000-000000000002",
};
