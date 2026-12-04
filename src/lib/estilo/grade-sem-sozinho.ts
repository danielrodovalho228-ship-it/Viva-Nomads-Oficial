/*
  Item 5 da auditoria anti-"cara de IA" (Gerente, 04/12): numa grelha de cartões, nenhum cartão fica sozinho na última
  linha. O número de colunas sai daqui (puro), e as classes são literais estáticos para o Tailwind as gerar.
  Ordem de escolha: primeiro as colunas que enchem todas as linhas (ou cabem numa linha só), a mais perto da preferida
  (empate: a maior); senão, as outras sem cartão sozinho, a que deixa a última linha mais cheia (empate: a mais perto da
  preferida). Computador até 6 colunas (decisão do Gerente, 04/12: 7 categorias = 4 + 3, não 7 espremidas numa linha).
  Com as opções abaixo não há cartão sozinho até 59 cartões.
*/
export type OpcoesDeColunas = { colunas: readonly number[]; preferida: number };

export const COLUNAS_TABLET: OpcoesDeColunas = { colunas: [2, 3, 4, 5], preferida: 3 };
export const COLUNAS_COMPUTADOR: OpcoesDeColunas = { colunas: [4, 5, 6], preferida: 6 };

export function colunasSemSozinho(n: number, { colunas, preferida }: OpcoesDeColunas): number {
  const cheia = (c: number) => n <= c || n % c === 0;
  const semSozinho = (c: number) => n <= c || n % c !== 1;
  const porPerto = (a: number, b: number) => Math.abs(a - preferida) - Math.abs(b - preferida) || b - a;
  const cheias = colunas.filter(cheia).sort(porPerto);
  if (cheias.length) return cheias[0];
  const fracaoDaUltima = (c: number) => (n % c) / c;
  const boas = colunas.filter(semSozinho).sort((a, b) => fracaoDaUltima(b) - fracaoDaUltima(a) || porPerto(a, b));
  return boas[0] ?? preferida;
}

const SM: Record<number, string> = { 2: "sm:grid-cols-2", 3: "sm:grid-cols-3", 4: "sm:grid-cols-4", 5: "sm:grid-cols-5" };
const LG: Record<number, string> = { 4: "lg:grid-cols-4", 5: "lg:grid-cols-5", 6: "lg:grid-cols-6" };

/** As classes de colunas da grelha (tablet e computador) para n cartões. */
export function classesDaGrade(n: number): string {
  return `sm:grid-cols-${colunasSemSozinho(n, COLUNAS_TABLET)} lg:grid-cols-${colunasSemSozinho(n, COLUNAS_COMPUTADOR)}`;
}
