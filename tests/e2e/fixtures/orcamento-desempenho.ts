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

// ── Catraca do JS (decisão do coordenador de 18/12, §40) ─────────────────────────────────────────────────────────────
// O /dashboard é a ÚNICA dívida de JS. O portão só falha acima do teto; o teto só desce (quando a cura entrar); quando
// a rota voltar ao orçamento (JS_KB_POR_ROTA), a catraca obriga a tirar a dívida da lista. As outras rotas não têm
// dívida: falham à primeira violação, como antes.

export interface DividaJs {
  /** KB (gzip) acima dos quais o portão falha. Só desce. */
  teto: number;
  dono: string;
  item: string;
}

/**
 * A dívida de JS registada. §40: o /dashboard entrou com teto de 605 KB (a main dava 595 KB; o excesso é item novo, por
 * decisão do Daniel, não do #4850). Na 1.ª corrida do portão com a t9609 crítica (lab-critico do #4872, job
 * 155004131528, main d831aa7e4, igual nas duas tentativas) o /dashboard mediu 475 KB, dentro dos 540 do orçamento, e a
 * catraca obrigou a tirá-lo. A dívida fica vazia: o /dashboard, como as outras rotas, falha à primeira violação.
 */
export const DIVIDA_JS: Record<string, DividaJs> = {};

/**
 * Julga o JS medido: rota sem orçamento é acusada; rota sem dívida estoura acima do orçamento; rota com dívida só
 * estoura acima do teto, e a que já cabe no orçamento tem de sair da lista da dívida.
 */
export function catracaJs(
  medidoKb: Readonly<Record<string, number>>,
  orcamentoKb: Readonly<Record<string, number>>,
  divida: Readonly<Record<string, Pick<DividaJs, "teto">>>,
): { estouros: string[]; sairDaDivida: string[] } {
  const estouros: string[] = [];
  const sairDaDivida: string[] = [];
  for (const [rota, kb] of Object.entries(medidoKb)) {
    const limite = orcamentoKb[rota];
    const d = divida[rota];
    if (limite === undefined) estouros.push(`${rota}: sem orçamento (medido ${kb} KB)`);
    else if (!d) {
      if (kb > limite) estouros.push(`${rota}: ${kb} KB > ${limite} KB`);
    } else if (kb > d.teto) estouros.push(`${rota}: ${kb} KB > teto da dívida ${d.teto} KB (orçamento ${limite} KB)`);
    else if (kb <= limite) sairDaDivida.push(`${rota}: ${kb} KB cabe no orçamento de ${limite} KB: a dívida sai da lista`);
  }
  return { estouros, sairDaDivida };
}

// ── Catraca das fotos (decisão do coordenador de 17/12, §32) ─────────────────────────────────────────────────────────
// A meta das fotos entrou com dívida registada. A catraca só aperta: falha um caso NOVO fora da lista, ou um caso da
// lista que PIOROU (pede mais do que o tamanho registado); e um caso da lista que já cabe no orçamento (ou que já não
// aparece) OBRIGA a tirá-lo da lista. Dona da cura: Code 7. As outras partes do orçamento não têm dívida.

/**
 * A unidade: uma imagem por superfície e por largura mostrada. As imagens do site são nomeadas pelo caminho; as fotos
 * enviadas (Storage, ou de fora) pelo papel, "foto enviada", porque o arquivo muda de anúncio para anúncio e de
 * laboratório para produção, e o defeito (o `sizes` do lugar) é o mesmo.
 */
export interface CasoFoto {
  superficie: string;
  foto: string;
  /** Largura mostrada, px CSS inteiros. */
  mostrada: number;
  /** Tamanho pedido hoje. */
  pedida: number;
  permitida: number;
}

export function nomeDaFoto(src: string, origemDoSite: string): string {
  const pedido = new URL(src, origemDoSite);
  const alvo = new URL(pedido.pathname === "/_next/image" ? (pedido.searchParams.get("url") ?? "") : src, origemDoSite);
  return alvo.origin === new URL(origemDoSite).origin ? alvo.pathname : "foto enviada";
}

export function chaveDoCaso(c: Pick<CasoFoto, "superficie" | "foto" | "mostrada">): string {
  return `${c.superficie} · ${c.foto} · ${c.mostrada} px`;
}

/**
 * Resto da parte 3 (18/12): o mesmo endereço é UM download. O Chrome, quando o arquivo de um tamanho maior do mesmo
 * `srcset` já está na cache, reusa-o numa foto pequena em vez de pedir o menor (provado com um `srcset` isolado: a foto
 * de 97 px inserida depois de a de 100vw carregar fica com o 828). No laboratório todos os anúncios usam a mesma
 * sala.png, e a galeria (a toda a largura, 828 com razão) fazia as miniaturas do mesmo arquivo parecerem pedir 828.
 * Por isso o pedido de cada endereço julga-se pela MAIOR largura mostrada entre as fotos da página que o usam: se essa
 * o justifica, as cópias pequenas não são pedido. Sem ninguém que o justifique, continua a ser caso, como antes.
 */
export function maiorMostradaPorEndereco(fotos: readonly FotoMedida[]): Map<string, number> {
  const maior = new Map<string, number>();
  for (const f of fotos) maior.set(f.src, Math.max(maior.get(f.src) ?? 0, Math.round(f.mostrada)));
  return maior;
}

/** Os casos que estouram numa superfície, um por chave, com o maior pedido visto. */
export function casosDeFotos(superficie: string, fotos: readonly FotoMedida[], origemDoSite: string): CasoFoto[] {
  const por = new Map<string, CasoFoto>();
  const maior = maiorMostradaPorEndereco(fotos);
  for (const f of fotos) {
    const mostrada = Math.round(f.mostrada);
    const caso: CasoFoto = { superficie, foto: nomeDaFoto(f.src, origemDoSite), mostrada, pedida: larguraPedida(f), permitida: larguraPermitida(mostrada) };
    if (caso.pedida <= caso.permitida) continue;
    if (caso.pedida <= larguraPermitida(maior.get(f.src) ?? mostrada)) continue; // reuso da cache, não pedido
    const k = chaveDoCaso(caso);
    const antes = por.get(k);
    if (!antes || caso.pedida > antes.pedida) por.set(k, caso);
  }
  return [...por.values()].sort((a, b) => chaveDoCaso(a).localeCompare(chaveDoCaso(b)));
}

/** As chaves de todas as fotos medidas numa superfície, dentro ou fora do orçamento (a mesma chave dos casos). */
export function chavesVistas(superficie: string, fotos: readonly FotoMedida[], origemDoSite: string): Set<string> {
  return new Set(fotos.map((f) => chaveDoCaso({ superficie, foto: nomeDaFoto(f.src, origemDoSite), mostrada: Math.round(f.mostrada) })));
}

/**
 * A catraca só aperta: falha por caso novo fora da lista ou por caso da lista que piorou; um caso da lista que foi
 * visto e já cabe tem de sair dela. Um caso da lista que não apareceu nesta medida (há fotos que dependem dos dados do
 * laboratório, como os atalhos da home, que só aparecem com anúncios na categoria) não se julga aqui: fica anotado.
 */
export function catraca(
  superficie: string,
  casos: readonly CasoFoto[],
  divida: Readonly<Record<string, number>>,
  vistas: ReadonlySet<string>,
): { novos: string[]; pioraram: string[]; sairDaLista: string[] } {
  const novos: string[] = [];
  const pioraram: string[] = [];
  const estouram = new Set<string>();
  for (const c of casos) {
    const k = chaveDoCaso(c);
    estouram.add(k);
    const registada = divida[k];
    if (registada === undefined) novos.push(`${k}: pede ${c.pedida} px (permitido ${c.permitida})`);
    else if (c.pedida > registada) pioraram.push(`${k}: pede ${c.pedida} px, a dívida registada é ${registada}`);
  }
  const sairDaLista = Object.keys(divida).filter((k) => k.startsWith(`${superficie} · `) && vistas.has(k) && !estouram.has(k));
  return { novos, pioraram, sairDaLista };
}

/** Os casos da lista desta superfície que a medida não viu (anotados, não julgados). */
export function dividaNaoVista(superficie: string, divida: Readonly<Record<string, number>>, vistas: ReadonlySet<string>): string[] {
  return Object.keys(divida).filter((k) => k.startsWith(`${superficie} · `) && !vistas.has(k));
}

/**
 * A dívida registada (chave → tamanho pedido hoje), a 390 px e densidade 2. Só encolhe. Acertada caso a caso com a
 * lista da Code 7 (comentário 7824113874 do #4854): 73 casos na main 08e419970. A cura da Code 7 (#4856, main
 * 16ded03c5) pôs 65 dentro do orçamento e a catraca tirou-os da lista (lab-critico do #4854, job 154766121344): 60
 * vistos a caber; os 5 atalhos da home não aparecem neste laboratório, mas são o mesmo componente do 6.º atalho
 * (cartao-hc-ufu), visto a caber, e o sizes novo dá 384 px a 167 px mostrados. Ficavam 8, dona Code 7.
 * Resto da parte 3 (pista temporária das Mensagens, 18/12): saem os 4 do /guia-fotos (o par passa pelo otimizador com o
 * sizes da coluna, 750 px a 354 mostrados) e os 2 avatares de parceiro (pelo otimizador, 128 px a 56 e 256 px a 96).
 * Ficavam 2, que a régua do `sizes` do código não explicava (dariam 256 e 640). O endereço anotado pelo laboratório
 * (lab-critico do #4863, job 154838072286) mostrou que os dois são a mesma sala.png a 828, o tamanho que a galeria do
 * anúncio pede a toda a largura: reuso da cache, não pedido (ver maiorMostradaPorEndereco). Sai o do /imoveis/[id],
 * onde a galeria está na página (lab-critico do #4863, job 154853865248: 0 acima de 2×). O do /proprietario/[id] era o
 * mesmo reuso, vindo da NAVEGAÇÃO da medida: o endereço resolvia-se a partir do anúncio, na mesma página, e a galeria
 * deixava o 828 na cache (provado isolado: na mesma página o mosaico fica com o 828; num contexto novo pede o 256). A t9609
 * passa a resolver o endereço noutro contexto, e o caso sai. A dívida das fotos fica vazia: a catraca acusa qualquer
 * caso novo.
 */
export const DIVIDA_FOTOS: Record<string, number> = {};
