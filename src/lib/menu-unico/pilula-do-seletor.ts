/*
  Item 31 da lista-master (prova ao vivo do menu, 18/12, 21:09–21:27 CST): o seletor de modo cortava o texto com três
  papéis. As três células iguais (≈ 81 px no painel de 308 do celular) não cabiam "ícone + Proprietário" (99 px): as
  células saíam da pílula, o polegar ficava mais estreito que o nome ("Proprietário" perdia o "o" em branco fora dele),
  "Avaliador" tocava a borda e os ícones encostavam nos textos vizinhos. PURO (node --test).

  A regra: com DUAS células, nada muda (o mockup A, travado em píxeis pela t2512). Com TRÊS (a conta parceira), a pílula
  fica compacta — sem ícones, o nome a 13,5 px — e cada coluna tem a largura do seu nome mais 8 px de cada lado
  (proporcional, numa grelha de `fr`); o polegar sai das mesmas proporções, por isso cobre sempre a célula inteira.
*/

/** A largura do nome de cada papel, medida na Inter 600 (as letras da casa) no tamanho da pílula (13,5 px). */
export const LARGURA_DO_NOME: Record<string, number> = { Morador: 55.7, Proprietário: 77.2, Avaliador: 61.3 };
/** As linhas do convite "Anunciar" / "meu imóvel", a 11,8 px (a mais larga decide). */
export const LARGURA_DA_LINHA_DO_CONVITE: Record<string, number> = { Anunciar: 51.7, "meu imóvel": 65.2 };
/** A folga de cada lado do nome, dentro da célula. */
export const FOLGA_DO_NOME = 8;
/** Um nome que a tabela não conhece: estimado por letra (por excesso — a Inter 600 a 13,5 px fica abaixo de 7,2 px/letra). */
const POR_LETRA = 7.2;

/** O que o painel tira à largura antes da pílula: margem do bloco 16+16, borda 1,5+1,5, enchimento 10+10, borda da pílula 1+1 e o p-1 (4+4). */
export const DESCONTO_ATE_A_PILULA = 32 + 3 + 20 + 2 + 8;

export type CelulaDaPilula = { tipo: "opcao"; rotulo: string } | { tipo: "convite"; linhas: string[] };

/** Três células ou mais: a pílula compacta (sem ícones, colunas pela largura do nome). */
export function pilulaCompacta(celulas: number): boolean {
  return celulas >= 3;
}

/** A largura que a célula precisa: o nome (ou a linha mais larga do convite) mais a folga dos dois lados. */
export function larguraPedida(c: CelulaDaPilula): number {
  const texto =
    c.tipo === "opcao"
      ? (LARGURA_DO_NOME[c.rotulo] ?? c.rotulo.length * POR_LETRA)
      : Math.max(...c.linhas.map((l) => LARGURA_DA_LINHA_DO_CONVITE[l] ?? l.length * POR_LETRA));
  return texto + 2 * FOLGA_DO_NOME;
}

/** Os pesos das colunas (a grelha `fr`). Duas células: iguais, como o mockup A. */
export function pesosDaPilula(celulas: CelulaDaPilula[]): number[] {
  if (!pilulaCompacta(celulas.length)) return celulas.map(() => 1);
  return celulas.map((c) => Math.round(larguraPedida(c) * 10) / 10);
}

/** `grid-template-columns` da pílula. */
export function colunasDaPilula(pesos: number[]): string {
  return pesos.map((p) => `minmax(0, ${p}fr)`).join(" ");
}

/**
 * O polegar na célula `indice`: a posição e a largura em CSS, das mesmas proporções da grelha (o espaço útil é a pílula
 * menos o p-1 dos dois lados, 8 px). Sem medir o DOM: o primeiro quadro do servidor já o põe no sítio.
 */
export function polegarDaPilula(pesos: number[], indice: number): { left: string; width: string } {
  const total = pesos.reduce((a, b) => a + b, 0);
  const antes = pesos.slice(0, indice).reduce((a, b) => a + b, 0);
  const fr = (n: number) => +(n / total).toFixed(6);
  return { left: `calc(4px + (100% - 8px) * ${fr(antes)})`, width: `calc((100% - 8px) * ${fr(pesos[indice] ?? 0)})` };
}

/** A largura de cada coluna num painel de `painel` px (para a trava pura: cada nome cabe, com a folga). */
export function larguraDasColunas(pesos: number[], painel: number): number[] {
  const util = painel - DESCONTO_ATE_A_PILULA;
  const total = pesos.reduce((a, b) => a + b, 0);
  return pesos.map((p) => (util * p) / total);
}
