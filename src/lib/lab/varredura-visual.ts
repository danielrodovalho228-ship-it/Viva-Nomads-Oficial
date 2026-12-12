/*
  Varredura visual do laboratório (ordem 2391, Pista 3): as superfícies 1–4 a 390, 768 e 1280 px.
  Superfície 1 = o visitante (página inicial e páginas públicas institucionais — decisão da Gerente); depois a busca e o
  anúncio. Caça: imagem quebrada, cartão sem foto, elemento por cima de outro (o toque não chega), texto cortado,
  rolagem lateral, alvo de toque menor que 44 px (a 390) e falha de acessibilidade séria ou crítica (axe).
  Puro (node --test): a medição na tela fica na spec t2399; aqui ficam a lista das páginas, a regra do corte e as
  exceções. Nenhuma exceção é silenciosa: cada uma diz por quê, e a que deixa de acontecer faz o teste cair.
*/

export const LARGURAS_VARREDURA = [390, 768, 1280] as const;
export type LarguraVarredura = (typeof LARGURAS_VARREDURA)[number];

export type Superficie = "visitante" | "busca" | "anuncio";
export type PaginaVarredura = { nome: string; superficie: Superficie; rota: string };

/** "anuncio" não tem rota fixa: a spec abre o primeiro cartão da busca (o anúncio que o visitante abriria). */
export const PAGINAS_VARREDURA: readonly PaginaVarredura[] = [
  { nome: "inicio", superficie: "visitante", rota: "/" },
  { nome: "como-funciona", superficie: "visitante", rota: "/como-funciona" },
  { nome: "precos", superficie: "visitante", rota: "/precos" },
  { nome: "para-proprietarios", superficie: "visitante", rota: "/para-proprietarios" },
  { nome: "empresas", superficie: "visitante", rota: "/empresas" },
  { nome: "parceiros", superficie: "visitante", rota: "/parceiros" },
  { nome: "sobre", superficie: "visitante", rota: "/sobre" },
  { nome: "ajuda", superficie: "visitante", rota: "/ajuda" },
  { nome: "seguranca", superficie: "visitante", rota: "/seguranca" },
  { nome: "termos", superficie: "visitante", rota: "/termos" },
  { nome: "privacidade", superficie: "visitante", rota: "/privacidade" },
  { nome: "busca", superficie: "busca", rota: "/buscar" },
  { nome: "anuncio", superficie: "anuncio", rota: "(primeiro cartão da busca)" },
];

export type Checagem = "rolagem-lateral" | "imagem-quebrada" | "cartao-sem-foto" | "sobreposto" | "texto-cortado" | "alvo-pequeno" | "axe";
/** alvo: tag + data-testid/id + até 40 letras do texto visível (nunca o HTML). */
export type Achado = { checagem: Checagem; alvo: string; detalhe: string };

export type ExcecaoVisual = {
  pagina: string;
  checagem: Checagem;
  /** Expressão regular sobre o alvo do achado. */
  alvo: string;
  /** Sem larguras, vale nas três. */
  larguras?: readonly number[];
  motivo: string;
  /** legitima: fica assim por decisão; pendente: defeito conhecido, à espera da cura da pista. */
  tipo: "legitima" | "pendente";
  pista?: "Code 1" | "Code 2" | "Code 4";
};

/**
 * As exceções, cada uma com o motivo. Pendente = achado do lote, com a pista dona da cura (ordem 2390/2391: a busca é
 * da Code 1, o resto do site da Code 4). Curou? O teste cai pela folga e a entrada sai.
 */
export const EXCECOES_VISUAIS: readonly ExcecaoVisual[] = [
  {
    pagina: "privacidade",
    checagem: "axe",
    alvo: "^scrollable-region-focusable$",
    larguras: [390],
    motivo: "Lote 1 (ordem 2391): a tabela da Política de Privacidade rola de lado no celular (div.overflow-x-auto) e não recebe o foco do teclado — quem não usa o toque não lê as colunas da direita (axe, sério).",
    tipo: "pendente",
    pista: "Code 4",
  },
];

export type MedidaCorte = {
  cortaFora: boolean;
  reticencias: boolean;
  limiteLinhas: boolean;
  largura: number;
  altura: number;
  scrollLargura: number;
  scrollAltura: number;
  clipado: boolean;
};

/** Texto que some sem aviso: o elemento esconde o que transborda, sem "…" nem limite de linhas. O sr-only não conta. */
export function textoCortado(m: MedidaCorte): boolean {
  if (!m.cortaFora || m.reticencias || m.limiteLinhas || m.clipado) return false;
  if (m.largura <= 2 || m.altura <= 2) return false;
  return m.scrollLargura > m.largura + 1 || m.scrollAltura > m.altura + 2;
}

const vale = (e: ExcecaoVisual, pagina: string, largura: number) => e.pagina === pagina && (!e.larguras || e.larguras.includes(largura));

export type Conferencia = { pagina: string; largura: number; novos: Achado[]; folgas: ExcecaoVisual[] };

/** Separa os achados novos (fazem cair) das exceções usadas; a exceção desta página e largura que não aconteceu é folga. */
export function conferirAchados(achados: readonly Achado[], pagina: string, largura: number, excecoes: readonly ExcecaoVisual[] = EXCECOES_VISUAIS): Conferencia {
  const daqui = excecoes.filter((e) => vale(e, pagina, largura));
  const usadas = new Set<ExcecaoVisual>();
  const novos = achados.filter((a) => {
    const e = daqui.find((x) => x.checagem === a.checagem && new RegExp(x.alvo).test(a.alvo));
    if (e) usadas.add(e);
    return !e;
  });
  return { pagina, largura, novos, folgas: daqui.filter((e) => !usadas.has(e)) };
}

/** Texto do teste: checagem, alvo e detalhe de cada achado novo; e cada folga, para a entrada sair. */
export function descreverAchados(c: Conferencia): string {
  const linhas = c.novos.map((a) => `${c.pagina} @${c.largura} ${a.checagem}: ${a.alvo} — ${a.detalhe}`);
  for (const f of c.folgas) linhas.push(`${c.pagina} @${c.largura} ${f.checagem}: "${f.alvo}" não aconteceu — a cura chegou: tire a entrada da lista`);
  return linhas.join("\n");
}
