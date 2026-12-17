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

/** Os casos que estouram numa superfície, um por chave, com o maior pedido visto. */
export function casosDeFotos(superficie: string, fotos: readonly FotoMedida[], origemDoSite: string): CasoFoto[] {
  const por = new Map<string, CasoFoto>();
  for (const f of fotos) {
    const mostrada = Math.round(f.mostrada);
    const caso: CasoFoto = { superficie, foto: nomeDaFoto(f.src, origemDoSite), mostrada, pedida: larguraPedida(f), permitida: larguraPermitida(mostrada) };
    if (caso.pedida <= caso.permitida) continue;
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
 * A dívida registada (chave → tamanho pedido hoje), a 390 px e densidade 2. Só encolhe. Medida no lab-critico do #4854
 * (job 154645414563, main 08e419970) e acertada caso a caso com a lista da Code 7 (comentário 7824113874 do #4854):
 * 73 casos. Saíram os de /precos, /pedidos e /avaliadores (redirecionam: as fotos contam onde a página está);
 * entraram os 5 atalhos da home que a medida deixava de fora, a /auth, a 404 e a /dashboard/ferramentas do dono.
 */
export const DIVIDA_FOTOS: Record<string, number> = {
  "/ · /images/app/app-boas-vindas.webp · 350 px": 828,
  "/ · /images/dashboard/dash-inquilino-welcome.webp · 350 px": 828,
  "/ · /images/dashboard/dash-prop-onboarding.webp · 350 px": 828,
  "/ · /images/home/cartao-3-quartos.webp · 167 px": 640,
  "/ · /images/home/cartao-aceita-pets.webp · 167 px": 640,
  "/ · /images/home/cartao-ate-2000.webp · 167 px": 640,
  "/ · /images/home/cartao-garagem.webp · 167 px": 640,
  "/ · /images/home/cartao-hc-ufu.webp · 167 px": 640,
  "/ · /images/home/cartao-home-office.webp · 167 px": 640,
  "/ · /images/home/home-diferencial-homeoffice.webp · 350 px": 828,
  "/ · /images/home/persona-executivo.webp · 300 px": 828,
  "/ · /images/home/persona-familia.webp · 300 px": 828,
  "/ · /images/home/persona-nomade.webp · 300 px": 828,
  "/ · /images/home/persona-saude.webp · 300 px": 828,
  "/ · /images/unicas/cf-seguro-condominio.webp · 350 px": 828,
  "/ · foto enviada · 94 px": 640,
  "/[nao-encontrada] · foto enviada · 105 px": 384,
  "/auth · /media/banner-simulador.webp · 332 px": 828,
  "/buscar · foto enviada · 108 px": 384,
  "/cidades/[cidade] · foto enviada · 105 px": 384,
  "/cidades/[cidade]/[polo] · foto enviada · 105 px": 384,
  "/como-funciona · /images/como-funciona/01-busque.webp · 348 px": 828,
  "/como-funciona · /images/como-funciona/02-converse.webp · 348 px": 828,
  "/como-funciona · /images/como-funciona/03-verifique.webp · 348 px": 828,
  "/como-funciona · /images/como-funciona/06-selo.webp · 348 px": 828,
  "/como-funciona · /images/como-funciona/07-anuncie.webp · 348 px": 828,
  "/como-funciona · /images/como-funciona/08-feche.webp · 348 px": 828,
  "/como-funciona · /images/unicas/cf-buscar-imoveis.webp · 348 px": 828,
  "/como-funciona · /images/unicas/cf-conversa-registrada.webp · 348 px": 828,
  "/como-funciona · /images/unicas/cf-devolucao.webp · 348 px": 828,
  "/como-funciona · /images/unicas/cf-pagamentos.webp · 348 px": 828,
  "/como-funciona · /images/unicas/cf-renovacao.webp · 348 px": 828,
  "/como-funciona · /media/como-funciona-01-converse.webp · 348 px": 828,
  "/como-funciona · /media/como-funciona-02-assine.webp · 348 px": 828,
  "/como-funciona · /media/como-funciona-03-qualifique.webp · 348 px": 828,
  "/como-funciona · /media/como-funciona-04-chaves.webp · 348 px": 828,
  "/dashboard · foto enviada · 97 px": 640,
  "/dashboard/ferramentas · /images/painel/ferramentas-analise.webp · 358 px": 828,
  "/dashboard/ferramentas · /images/painel/ferramentas-fechamento.webp · 358 px": 828,
  "/dashboard/ferramentas · /images/painel/ferramentas-protecao.webp · 358 px": 828,
  "/empresas · /images/como-funciona/04-assine.webp · 348 px": 828,
  "/empresas · /images/unicas/empresas-homeoffice.webp · 350 px": 828,
  "/empresas · /images/unicas/empresas-mobilidade.webp · 348 px": 828,
  "/empresas · /images/unicas/empresas-passo-escolha.webp · 348 px": 828,
  "/empresas · /images/unicas/empresas-passo-necessidade.webp · 348 px": 828,
  "/empresas · /images/unicas/empresas-recibo.webp · 348 px": 828,
  "/guia-fotos · /guia-fotos/quarto_bom.webp · 354 px": 1200,
  "/guia-fotos · /guia-fotos/quarto_ruim.webp · 354 px": 1200,
  "/guia-fotos · /guia-fotos/sala_boa.webp · 354 px": 1200,
  "/guia-fotos · /guia-fotos/sala_ruim.webp · 354 px": 1200,
  "/imoveis/[id] · foto enviada · 97 px": 828,
  "/para-proprietarios · /images/unicas/prop-sala-preparada.webp · 350 px": 828,
  "/para-proprietarios · /images/unicas/proprietarios-caucao.webp · 348 px": 828,
  "/para-proprietarios · /images/unicas/proprietarios-contrato.webp · 348 px": 828,
  "/para-proprietarios · /images/unicas/proprietarios-custos.webp · 348 px": 828,
  "/para-proprietarios · /images/unicas/proprietarios-ocupacao.webp · 348 px": 828,
  "/parceiros · /images/como-funciona/05-qualifique.webp · 350 px": 828,
  "/parceiros · /images/unicas/parceiros-empresas.webp · 348 px": 828,
  "/parceiros · /images/unicas/parceiros-fotografos.webp · 348 px": 828,
  "/parceiros · /images/unicas/parceiros-gestores.webp · 348 px": 828,
  "/parceiros · /images/unicas/parceiros-mobilia.webp · 348 px": 828,
  "/parceiros · /images/unicas/parceiros-passo-avaliado.webp · 348 px": 828,
  "/parceiros · /images/unicas/parceiros-passo-cadastro.webp · 348 px": 828,
  "/parceiros · /images/unicas/parceiros-passo-confere.webp · 348 px": 828,
  "/parceiros · /images/unicas/parceiros-passo-pedidos.webp · 348 px": 828,
  "/parceiros · /images/unicas/parceiros-seguros.webp · 348 px": 828,
  "/parceiros · /images/unicas/parceiros-servicos.webp · 348 px": 828,
  "/parceiros · /images/unicas/qualificar-hero.webp · 348 px": 828,
  "/parceiros/[slug] · foto enviada · 96 px": 640,
  "/parceiros/avaliadores · /images/unicas/qualificar-hero.webp · 350 px": 828,
  "/parceiros/buscar · foto enviada · 56 px": 640,
  "/proprietario/[id] · foto enviada · 105 px": 384,
  "/proprietario/[id] · foto enviada · 215 px": 828,
};
