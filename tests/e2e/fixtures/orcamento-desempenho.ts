/**
 * Orçamento de desempenho do laboratório (t9609). Decisão do coordenador de 17/12, na frente de desempenho: o que já
 * foi curado não volta a piorar sem alguém dar por isso.
 *
 * Metas fixadas por ele:
 *   - telas do morador com conteúdo em até 2 s;
 *   - TTFB da /buscar abaixo de 300 ms quando vem da cache;
 *   - foto no celular sem passar de cerca de 2× a largura mostrada.
 * O peso do JS por rota não tem meta dele: o orçamento é a medida do laboratório na main do dia em que a guarda nasceu,
 * com 10% de folga (ver JS_KB_POR_ROTA).
 *
 * Módulo puro (sem Playwright): as regras de corte são provadas em tests/laboratorio/orcamento-desempenho.test.ts.
 */

export const ORCAMENTO = {
  conteudoMoradorMs: 2000,
  ttfbBuscarCacheMs: 300,
  fatorFoto: 2,
} as const;

/**
 * Peso do JS (KB comprimidos em gzip) que cada rota carrega, a 390 px. Medido no laboratório; o orçamento é a medida
 * mais 10%, arredondada para cima à dezena. Rota medida sem entrada aqui é acusada (não passa calada).
 */
export const JS_KB_POR_ROTA: Record<string, number> = {
  // Lab-critico do #4854 (job 154617542228, main 08e419970), igual nas duas tentativas: 450, 594, 502 e 483 KB.
  "/": 500,
  "/buscar": 660,
  "/imoveis/[id]": 560,
  "/dashboard": 540,
};

/**
 * Os tamanhos que o otimizador do Next serve (imageSizes + deviceSizes, os padrões do Next 16: o next.config.ts não os
 * muda). O navegador escolhe no srcset o menor que cobre a largura mostrada × a densidade da tela.
 */
export const TAMANHOS_DE_IMAGEM = [32, 48, 64, 96, 128, 256, 384, 640, 750, 828, 1080, 1200, 1920, 2048, 3840] as const;

export function mediana(n: readonly number[]): number {
  if (n.length === 0) throw new Error("mediana de lista vazia");
  const o = [...n].sort((a, b) => a - b);
  return o[Math.floor(o.length / 2)];
}

/** "Conteúdo em até 2 s": 2000 ms cabe. */
export function conteudoEstoura(ms: number): boolean {
  return ms > ORCAMENTO.conteudoMoradorMs;
}

/** "Abaixo de 300 ms": 300 já estoura. */
export function ttfbEstoura(ms: number): boolean {
  return ms >= ORCAMENTO.ttfbBuscarCacheMs;
}

/**
 * "Cerca de 2×": o menor tamanho do Next que cobre 2× a largura mostrada (em px CSS). É o que o navegador pede, a
 * densidade 2, quando o `sizes` da foto diz a verdade; pedir um tamanho acima disso é foto maior do que a tela usa.
 * Acima do maior tamanho, o próprio dobro.
 */
export function larguraPermitida(mostradaCss: number): number {
  const alvo = Math.ceil(mostradaCss * ORCAMENTO.fatorFoto);
  return TAMANHOS_DE_IMAGEM.find((t) => t >= alvo) ?? alvo;
}

export interface FotoMedida {
  /** currentSrc da imagem. */
  src: string;
  /** Largura mostrada, em px CSS. */
  mostrada: number;
  /** Largura do arquivo que chegou. */
  natural: number;
}

/**
 * A largura PEDIDA: no otimizador do Next é o `w` do endereço (o arquivo que volta pode ser menor, se o original for
 * menor, e esconderia um `sizes` errado); fora do otimizador, é a largura do próprio arquivo.
 */
export function larguraPedida(f: Pick<FotoMedida, "src" | "natural">): number {
  const u = new URL(f.src, "http://x");
  const w = u.pathname.endsWith("/_next/image") ? Number(u.searchParams.get("w")) : NaN;
  return Number.isFinite(w) && w > 0 ? w : f.natural;
}

export function estourosDeFotos(fotos: readonly FotoMedida[]): string[] {
  const fora: string[] = [];
  for (const f of fotos) {
    const pediu = larguraPedida(f);
    const permitido = larguraPermitida(f.mostrada);
    if (pediu > permitido) fora.push(`${f.src}: pediu ${pediu} px, mostrada ${Math.round(f.mostrada)} px, permitido ${permitido} px`);
  }
  return fora;
}

export function estourosDeJs(medidoKb: Readonly<Record<string, number>>, orcamentoKb: Readonly<Record<string, number>>): string[] {
  const fora: string[] = [];
  for (const [rota, kb] of Object.entries(medidoKb)) {
    const limite = orcamentoKb[rota];
    if (limite === undefined) fora.push(`${rota}: sem orçamento (medido ${kb} KB)`);
    else if (kb > limite) fora.push(`${rota}: ${kb} KB > ${limite} KB`);
  }
  return fora;
}
