/*
  Fatia 4 da página nova do anúncio: a medida por bloco. PURO. Decisão do coordenador de 18/12, opção (A): a fidelidade
  mede-se bloco a bloco (cada secção da página contra a mesma secção da referência do mockup), porque os dados do
  produto e as regras decididas ganham ao mockup e mudam o comprimento do texto de alguns blocos. Cercas:
   1. os blocos (com a moldura) cobrem pelo menos 95% da área (cobertura);
   2. acima de 25% tapado, um bloco não aprova por píxeis: passa à medida da estrutura (fracaoTapada, modoDoBloco,
      medirEstrutura);
   3. cada zona tapada tem um tipo da lista e uma razão (zonaValida); a lista está no LEIA-ME das capturas;
   4. o arranjo: a ordem dos blocos é a do mockup e o espaço entre vizinhos fica a ±4 px (medirArranjo);
   5. cada bloco aprovado fica preso pela t9612 (BLOCOS_APROVADOS em blocos-do-anuncio.ts).
  Os píxeis de cada bloco medem-se com diferencaDePixels e TOLERANCIA_FIDELIDADE (lib/cadastro-v2/fidelidade).
*/

export const COBERTURA_MINIMA = 0.95;
export const LIMITE_TAPADO = 0.25;
export const FOLGA_ENTRE_BLOCOS = 4;
/**
 * O fundo é estrito: a soma das diferenças dos três canais até 6. Com 30, o branco de um cartão (26 de #f4f7f8) passava
 * por fundo e a cobertura não mordia (medida de base da corrida 50266478343).
 */
export const LIMIAR_DO_FUNDO = 6;

export function ehCorDoFundo(r: number, g: number, b: number, fundo: readonly [number, number, number]): boolean {
  return Math.abs(r - fundo[0]) + Math.abs(g - fundo[1]) + Math.abs(b - fundo[2]) <= LIMIAR_DO_FUNDO;
}
/** dados do exemplo · regra decidida · nota de desenho · moldura (o telefone e o cabeçalho comum a todas as páginas). */
export const TIPOS_DE_ZONA = ["dados", "regra", "nota", "moldura"] as const;
export type TipoDeZona = (typeof TIPOS_DE_ZONA)[number];

export interface Caixa {
  x: number;
  y: number;
  largura: number;
  altura: number;
}
export interface Bloco {
  id: string;
  caixa: Caixa;
}

/** A área coberta por um conjunto de caixas, sem contar duas vezes o que se sobrepõe, dentro de uma página. */
function areaCoberta(caixas: readonly Caixa[], dentro: Caixa): number {
  const xs = new Set<number>([dentro.x, dentro.x + dentro.largura]);
  const ys = new Set<number>([dentro.y, dentro.y + dentro.altura]);
  const recortadas = caixas
    .map((c) => ({
      x0: Math.max(c.x, dentro.x),
      y0: Math.max(c.y, dentro.y),
      x1: Math.min(c.x + c.largura, dentro.x + dentro.largura),
      y1: Math.min(c.y + c.altura, dentro.y + dentro.altura),
    }))
    .filter((c) => c.x1 > c.x0 && c.y1 > c.y0);
  for (const c of recortadas) {
    xs.add(c.x0);
    xs.add(c.x1);
    ys.add(c.y0);
    ys.add(c.y1);
  }
  const X = [...xs].sort((a, b) => a - b);
  const Y = [...ys].sort((a, b) => a - b);
  let area = 0;
  for (let i = 0; i < X.length - 1; i++)
    for (let j = 0; j < Y.length - 1; j++) {
      const cx = (X[i] + X[i + 1]) / 2;
      const cy = (Y[j] + Y[j + 1]) / 2;
      if (recortadas.some((c) => cx > c.x0 && cx < c.x1 && cy > c.y0 && cy < c.y1)) area += (X[i + 1] - X[i]) * (Y[j + 1] - Y[j]);
    }
  return area;
}

/** Cerca 1: a fração da página coberta pelos blocos e pelas zonas da moldura. */
export function cobertura(blocos: readonly Bloco[], moldura: readonly Caixa[], pagina: { largura: number; altura: number }): number {
  const dentro = { x: 0, y: 0, ...pagina };
  return areaCoberta([...blocos.map((b) => b.caixa), ...moldura], dentro) / (pagina.largura * pagina.altura);
}

/**
 * Cerca 1 com o fundo: as caixas dos blocos deixam de fora as margens e os intervalos entre blocos, que são só fundo.
 * Esse fundo conta como coberto píxel a píxel, e só onde está limpo (ehFundo diz se o píxel é a cor do fundo). Assim,
 * conteúdo sem data-bloco fora dos blocos não é fundo, baixa a cobertura e falha a cerca: nada fica por medir.
 */
export function coberturaComFundo(
  blocos: readonly Bloco[],
  moldura: readonly Caixa[],
  pagina: { largura: number; altura: number },
  ehFundo: (x: number, y: number) => boolean,
): number {
  const { largura, altura } = pagina;
  const dentro = new Uint8Array(largura * altura);
  for (const c of [...blocos.map((b) => b.caixa), ...moldura]) {
    const x0 = Math.max(0, Math.floor(c.x));
    const x1 = Math.min(largura, Math.ceil(c.x + c.largura));
    for (let y = Math.max(0, Math.floor(c.y)); y < Math.min(altura, Math.ceil(c.y + c.altura)); y++) dentro.fill(1, y * largura + x0, y * largura + x1);
  }
  let cobertos = 0;
  for (let y = 0; y < altura; y++)
    for (let x = 0; x < largura; x++) if (dentro[y * largura + x] || ehFundo(x, y)) cobertos++;
  return cobertos / (largura * altura);
}

/** Cerca 2: a fração da área de um bloco que está tapada (só conta o que cai dentro do bloco). */
export function fracaoTapada(bloco: Caixa, zonas: readonly Caixa[]): number {
  return areaCoberta(zonas, bloco) / (bloco.largura * bloco.altura);
}

export function modoDoBloco(fracao: number): "pixeis" | "estrutura" {
  return fracao <= LIMITE_TAPADO ? "pixeis" : "estrutura";
}

/** Cerca 3: uma zona tapada só vale com um dos tipos e uma razão escrita. */
export function zonaValida(z: { tipo: string; razao: string }): boolean {
  return (TIPOS_DE_ZONA as readonly string[]).includes(z.tipo) && z.razao.trim().length > 0;
}

/**
 * As colunas: um bloco junta-se à primeira coluna (da esquerda) com que se sobrepõe em mais de metade da largura do mais
 * largo dos dois. A 390, a galeria de ponta a ponta e os cartões com margem são uma coluna; a 1280, a caixa do preço
 * (à direita) é outra, e os blocos de ponta a ponta ficam na da esquerda.
 */
function porColuna(blocos: readonly Bloco[]): Bloco[][] {
  const colunas: Bloco[][] = [];
  const sobrepoe = (a: Caixa, c: Caixa) =>
    Math.min(a.x + a.largura, c.x + c.largura) - Math.max(a.x, c.x) > Math.max(a.largura, c.largura) / 2;
  for (const b of [...blocos].sort((a, c) => a.caixa.x - c.caixa.x || c.caixa.largura - a.caixa.largura)) {
    const col = colunas.find((c) => c.some((x) => sobrepoe(x.caixa, b.caixa)));
    if (col) col.push(b);
    else colunas.push([b]);
  }
  return colunas.map((c) => c.sort((a, d) => a.caixa.y - d.caixa.y));
}

/** Cerca 4: a ordem dos blocos (por coluna, de cima para baixo) e o espaço entre vizinhos, contra o mockup. */
export function medirArranjo(ref: readonly Bloco[], pag: readonly Bloco[]) {
  const problemas: string[] = [];
  const idsRef = new Set(ref.map((b) => b.id));
  const idsPag = new Set(pag.map((b) => b.id));
  for (const id of idsRef) if (!idsPag.has(id)) problemas.push(`falta na página o bloco ${id}`);
  for (const id of idsPag) if (!idsRef.has(id)) problemas.push(`sobra na página o bloco ${id}, que o mockup não tem`);
  const sequencia = (bs: readonly Bloco[]) => porColuna(bs.filter((b) => idsRef.has(b.id) && idsPag.has(b.id))).map((c) => c.map((b) => b.id));
  const sRef = sequencia(ref);
  const sPag = sequencia(pag);
  const ordem = JSON.stringify(sRef) === JSON.stringify(sPag);
  if (!ordem) problemas.push(`ordem dos blocos: mockup ${JSON.stringify(sRef)}, página ${JSON.stringify(sPag)}`);
  let espacos = true;
  const caixaDe = (bs: readonly Bloco[], id: string) => bs.find((b) => b.id === id)!.caixa;
  for (const col of sRef)
    for (let i = 1; i < col.length; i++) {
      const [a, c] = [col[i - 1], col[i]];
      if (!idsPag.has(a) || !idsPag.has(c)) continue;
      const gRef = caixaDe(ref, c).y - (caixaDe(ref, a).y + caixaDe(ref, a).altura);
      const gPag = caixaDe(pag, c).y - (caixaDe(pag, a).y + caixaDe(pag, a).altura);
      if (Math.abs(gPag - gRef) > FOLGA_ENTRE_BLOCOS) {
        espacos = false;
        problemas.push(`espaço ${a} → ${c}: ${Math.round(gPag)} px na página, ${Math.round(gRef)} px no mockup (±${FOLGA_ENTRE_BLOCOS})`);
      }
    }
  return { ordem, espacos, problemas, ok: problemas.length === 0 };
}

/**
 * Cercas 4 e 5: a parte do arranjo que já se exige, a dos blocos aprovados. Um aprovado não pode faltar; a ordem dos
 * aprovados é a do mockup; e o espaço entre dois aprovados vizinhos no mockup fica a ±4 px. Os outros blocos medem-se
 * (medirArranjo) e relatam-se, mas só passam a contar quando forem aprovados.
 */
export function arranjoExigido(ref: readonly Bloco[], pag: readonly Bloco[], aprovados: readonly string[]): string[] {
  const so = new Set(aprovados);
  const idsPag = new Set(pag.map((b) => b.id));
  const problemas = aprovados.filter((id) => !idsPag.has(id)).map((id) => `falta na página o bloco aprovado ${id}`);
  const r = medirArranjo(
    ref.filter((b) => so.has(b.id)),
    pag.filter((b) => so.has(b.id)),
  );
  if (!r.ordem) problemas.push(...r.problemas.filter((p) => p.startsWith("ordem")));
  const vizinhos = porColuna(ref).flatMap((col) => col.slice(1).map((c, i) => [col[i].id, c.id] as const));
  const de = (bs: readonly Bloco[], id: string) => bs.find((b) => b.id === id)?.caixa;
  for (const [a, c] of vizinhos) {
    const [ra, rc, pa, pc] = [de(ref, a), de(ref, c), de(pag, a), de(pag, c)];
    if (!so.has(a) || !so.has(c) || !ra || !rc || !pa || !pc) continue;
    const gRef = rc.y - (ra.y + ra.altura);
    const gPag = pc.y - (pa.y + pa.altura);
    if (Math.abs(gPag - gRef) > FOLGA_ENTRE_BLOCOS) problemas.push(`espaço ${a} → ${c}: ${Math.round(gPag)} px na página, ${Math.round(gRef)} px no mockup (±${FOLGA_ENTRE_BLOCOS})`);
  }
  return problemas;
}

export interface ItemDeTexto {
  texto: string;
  tamanho: number;
  peso: number;
  /** O espaço desde o texto anterior; null quando entre os dois havia uma zona tapada (não se compara). */
  espacoAntes: number | null;
  /** A caixa do texto, nas coordenadas do bloco ou da raiz (as mesmas das zonas). */
  caixa?: Caixa;
}

/**
 * Cerca 2 com as zonas: na medida da estrutura, os textos cujo centro cai numa zona tapada (dados, regra ou nota) saem,
 * de cada lado, como saem os píxeis tapados. O espaço antes de um texto cujo vizinho de cima saiu atravessa a zona, que
 * muda com os dados: fica null e não se compara.
 */
export function semZonas<T extends ItemDeTexto>(itens: readonly T[], zonas: readonly Caixa[]): T[] {
  const dentro = (c?: Caixa) => {
    if (!c) return false;
    const [cx, cy] = [c.x + c.largura / 2, c.y + c.altura / 2];
    return zonas.some((z) => cx > z.x && cx < z.x + z.largura && cy > z.y && cy < z.y + z.altura);
  };
  const saida: T[] = [];
  let saiuAntes = false;
  for (const [i, item] of itens.entries()) {
    if (dentro(item.caixa)) {
      saiuAntes = true;
      continue;
    }
    saida.push(i > 0 && saiuAntes ? { ...item, espacoAntes: null } : item);
    saiuAntes = false;
  }
  return saida;
}

/**
 * Cerca 2, a medida da estrutura (para um bloco acima de 25% tapado): os textos pela ordem, com o tamanho e o peso da
 * letra iguais e o espaço antes de cada um a ±4 px. O texto em si não se compara (são os dados ou a regra que ganham).
 */
export function medirEstrutura(ref: readonly ItemDeTexto[], pag: readonly ItemDeTexto[]) {
  const problemas: string[] = [];
  if (ref.length !== pag.length) problemas.push(`quantidade de textos: ${pag.length} na página, ${ref.length} no mockup`);
  for (let i = 0; i < Math.min(ref.length, pag.length); i++) {
    const [r, p] = [ref[i], pag[i]];
    if (r.tamanho !== p.tamanho || r.peso !== p.peso)
      problemas.push(`#${i} «${r.texto}»: tamanho/peso ${p.tamanho}/${p.peso} na página, ${r.tamanho}/${r.peso} no mockup (ordem dos textos)`);
    if (i > 0 && p.espacoAntes !== null && r.espacoAntes !== null && Math.abs(p.espacoAntes - r.espacoAntes) > FOLGA_ENTRE_BLOCOS)
      problemas.push(`#${i} «${r.texto}»: espaço antes ${p.espacoAntes} px na página, ${r.espacoAntes} px no mockup`);
  }
  return { ok: problemas.length === 0, problemas };
}
