/*
  F1 (vistoria guiada) — os textos que as correcções do coordenador fixaram (Gerente, 10/12). PURO.
  C1 (tela 7): quem analisa é dito com verdade — a comparação preparada pelo assistente de IA diz isso; a decisão é de uma
     pessoa da equipe; nenhum nome de gente inventado.
  C2 (tela 6): o prazo de conferência fica pendente da Dra. Beatriz (P2: aceitação por silêncio e número de dias).
  C3 (tela 1): o momento é só indicador, vem do contrato.
  C4 (telas 5 e 6): a leitura automática descreve a aparência, nunca a causa.
*/

export const ANALISE_DA_VIVA = {
  passo: "Análise da Viva",
  preparo: "A comparação das fotos dos dois lados foi preparada pelo assistente de IA da Viva.",
  decisao: "Quem decide o estado do item é uma pessoa da equipe da Viva.",
  falar: "Falar com a equipe",
} as const;

export const PRAZO_CONFERENCIA = {
  titulo: "Prazo para conferir: em definição",
  texto: "Pendente P2, com a Dra. Beatriz: se o silêncio no prazo vale como aceitação, e o número de dias. Até lá, este texto é provisório.",
} as const;

export const MOMENTO = {
  rotulo: "Momento",
  origem: (c: { codigo: string; entrada: string; estadia: string }) => `Vem do contrato ${c.codigo}: entrada da Marina em ${c.entrada}, estadia de ${c.estadia}.`,
} as const;

export const LEITURA_AUTOMATICA = {
  rotulo: "Leitura automática",
  aviso: "O sistema sugere o inventário e descreve o que se vê em cada item, sem dizer a causa. Quem confirma é você: nada entra no registro sem o seu toque.",
} as const;
