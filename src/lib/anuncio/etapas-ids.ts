/*
  IDs das etapas do assistente de cadastro em 10 passos — PURO, sem dependências, para a prontidão, a nota do anúncio e o
  editor apontarem a etapa pelo NOME (nunca por número solto).
  E1436 (mockups e1436-cadastro-completo, aprovados em 11/12), a ordem nova:
    1 Tipo · 2 Endereço · 3 Fotos · 4 Detalhes e comodidades · 5 Regras · 6 Preço · 7 Disponibilidade · 8 Título e
    descrição · 9 Documentos e confiança · 10 Revise e publique.
  Detalhes e comodidades são UMA etapa: `comodidades` é a mesma posição de `detalhes` (a parte das comodidades, com as
  suas três partes, vive dentro dela). `onde`, `espaco` e `revisar` são os nomes dos 6 passos anteriores (Prompt 43), e
  `datas` e `titulo` os do mockup do computador (?etapa=datas, ?etapa=titulo), mantidos como apelidos.
*/
export const ETAPA = {
  tipo: 0,
  endereco: 1,
  fotos: 2,
  detalhes: 3,
  comodidades: 3,
  regras: 4,
  preco: 5,
  disponibilidade: 6,
  descricao: 7,
  documentos: 8,
  revisao: 9,
  onde: 1,
  espaco: 3,
  revisar: 9,
  datas: 6,
  titulo: 7,
} as const;
export type IdEtapa = (typeof ETAPA)[keyof typeof ETAPA];
