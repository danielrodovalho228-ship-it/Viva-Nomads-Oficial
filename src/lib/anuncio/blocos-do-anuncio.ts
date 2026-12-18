/*
  Fatia 4 da página nova do anúncio: os blocos da medida por bloco (decisão do coordenador, 18/12, opção A). PURO.
  Cada bloco tem o mesmo id na página (o atributo data-bloco) e na referência do mockup (um seletor, ou o cartão pelo
  título da secção). A t9613 regista as caixas dos blocos da referência em referencia-<largura>.json; a t9612 mede-os.
*/
import type { TipoDeZona } from "./fidelidade-por-bloco";

export type Largura = 390 | 1280;

/**
 * Onde está o bloco no mockup: um seletor dentro da raiz (se achar vários elementos, mede-se a caixa que os junta), ou o
 * .card cujo título (.sec) começa por este texto.
 */
export type NoMockup = { seletor: string } | { cartao: string };

export interface DefinicaoDeBloco {
  id: string;
  mockup: NoMockup;
  /** O bloco inteiro é moldura (tapado e fora das medidas de píxeis, de estrutura e do arranjo); não existe na página. */
  moldura?: string;
  /** O seletor na página, quando não é [data-bloco="id"] (a barra de baixo é um componente partilhado). */
  pagina?: string;
}

/** O seletor do bloco na página; vários elementos com o mesmo data-bloco medem-se pela caixa que os junta. */
export function seletorNaPagina(b: DefinicaoDeBloco): string {
  return b.pagina ?? `[data-bloco="${b.id}"]`;
}

const CARTOES: readonly DefinicaoDeBloco[] = [
  { id: "sobre", mockup: { cartao: "Sobre o imóvel" } },
  { id: "destaques", mockup: { cartao: "Destaques" } },
  { id: "localizacao", mockup: { cartao: "Localização" } },
  { id: "perto", mockup: { cartao: "O que tem por perto" } },
  { id: "caminho", mockup: { cartao: "Ver o caminho para morar" } },
  { id: "disponibilidade", mockup: { cartao: "Disponibilidade" } },
  { id: "incluso", mockup: { cartao: "O imóvel e o que está incluso" } },
  { id: "trabalho", mockup: { cartao: "Espaço de trabalho" } },
  { id: "regras", mockup: { cartao: "Regras da estadia" } },
  { id: "bom-saber", mockup: { cartao: "Bom saber" } },
  { id: "nivel", mockup: { cartao: "Nível Essencial" } },
  { id: "privacidade", mockup: { cartao: "Privacidade" } },
  { id: "avaliacoes", mockup: { cartao: "Avaliações" } },
];

/** O cabeçalho é comum a todas as páginas e não é do anúncio: tapa-se como moldura (resposta do coordenador). */
const CABECALHO: DefinicaoDeBloco = { id: "cabecalho", mockup: { seletor: ".hd" }, moldura: "cabeçalho comum a todas as páginas, com linha de conformidade própria" };

/** Os blocos de cada largura, pela ordem do mockup. */
export const BLOCOS: Record<Largura, readonly DefinicaoDeBloco[]> = {
  390: [
    CABECALHO,
    { id: "faixa", mockup: { seletor: ".banner" } },
    { id: "galeria", mockup: { seletor: ".gal" } },
    { id: "cabeca", mockup: { seletor: ".ttl" } },
    ...CARTOES,
    { id: "proprietario", mockup: { cartao: "Sobre o proprietário" } },
    { id: "outros", mockup: { cartao: "Outros imóveis em" } },
    { id: "barra", mockup: { seletor: ".bb" }, pagina: '[data-testid="barra-fixa-imovel"]' },
  ],
  1280: [
    CABECALHO,
    { id: "faixa", mockup: { seletor: ".banner" } },
    { id: "cabeca", mockup: { seletor: ".wrap > .ttl, .wrap > .meta, .wrap > .pills" } },
    { id: "galeria", mockup: { seletor: ".gal" } },
    ...CARTOES,
    { id: "preco", mockup: { seletor: ".price" } },
    { id: "proprietario", mockup: { cartao: "Sobre o proprietário" } },
    { id: "outros", mockup: { cartao: "Outros imóveis em" } },
  ],
};

export interface RazaoDeZona {
  bloco: string;
  tipo: TipoDeZona;
  razao: string;
}

/**
 * As notas de desenho (tipo 3): texto do designer escrito como se fosse página. Na referência tapa-se o elemento de
 * texto que contém o trecho; a lista vai para quem desenha os mockups. Só entram as que não deixam dúvida.
 */
export const NOTAS_DE_DESENHO: readonly (RazaoDeZona & { trecho: string; larguras: readonly Largura[] })[] = [
  { bloco: "regras", tipo: "nota", trecho: "Acaba a contradição", razao: "explica a melhoria do mockup, não é texto da página", larguras: [390, 1280] },
  { bloco: "bom-saber", tipo: "nota", trecho: "Fechado, cada tema resume-se", razao: "descreve o comportamento e as outras telas do mockup", larguras: [390] },
  { bloco: "nivel", tipo: "nota", trecho: "Fechado, o bloco fica curto", razao: "descreve o comportamento e as outras telas do mockup", larguras: [390] },
  { bloco: "incluso", tipo: "nota", trecho: "A lista completa abre aqui", razao: "comenta o tamanho da lista num imóvel completo", larguras: [390, 1280] },
  { bloco: "perto", tipo: "nota", trecho: "Neste imóvel é só isto", razao: "remete para a página e explica a regra do mockup", larguras: [1280] },
  { bloco: "trabalho", tipo: "nota", trecho: "Mesa, cadeira e silêncio são exemplo", razao: "diz que o conteúdo do cartão é exemplo", larguras: [390, 1280] },
  { bloco: "cabeca", tipo: "nota", trecho: "A divisão é exemplo neste anúncio", razao: "diz que a divisão dos custos é exemplo; partilha o parágrafo com texto da página, que fica tapado com ela", larguras: [390] },
  { bloco: "preco", tipo: "nota", trecho: "A divisão é exemplo neste anúncio", razao: "diz que a divisão dos custos é exemplo; partilha o parágrafo com texto da página, que fica tapado com ela", larguras: [1280] },
  { bloco: "outros", tipo: "nota", trecho: "Cartões de exemplo", razao: "diz que os cartões do mockup são de exemplo", larguras: [390, 1280] },
];

/**
 * A cor do fundo de cada largura (o do ecrã do mockup a 390, o branco da página a 1280). Fora dos blocos, o fundo só
 * conta para a cobertura onde tem esta cor (coberturaComFundo): conteúdo sem bloco não passa por fundo.
 */
export const FUNDO: Record<Largura, readonly [number, number, number]> = { 390: [244, 247, 248], 1280: [255, 255, 255] };

/** Cerca 5: os blocos aprovados (≤ 0,5% por píxeis, ou pela estrutura acima de 25% tapado), presos pela t9612. */
export const BLOCOS_APROVADOS: Record<Largura, readonly string[]> = { 390: [], 1280: [] };
