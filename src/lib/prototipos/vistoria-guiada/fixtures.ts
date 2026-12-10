/*
  F1 (vistoria guiada) — os DADOS DE ENSAIO do protótipo das 8 telas. PURO.
  O protótipo e a tela real usam os MESMOS dados: na construção da F1 (Code 4), a tela real abre com estes dados e a
  captura dela compara-se com a captura de referência daqui (diferença tolerada de 0,5%).
  Fotos só do acervo de exemplo da casa (public/images/imoveis/ube, anúncio ube-003); nenhuma pessoa nas fotos. As duas
  partes do ensaio são Marina Costa (moradora, faz a captura) e Paulo Mendes (proprietário, confere). Nenhum outro nome
  de pessoa: a equipe da Viva aparece como equipe (correcção C1 do coordenador).
  As classes de recorte das fotos (ampliação e ponto de origem) estão escritas por inteiro aqui, para o Tailwind as gerar.
*/

export const TELAS = [
  { n: 1, nome: "Abertura" },
  { n: 2, nome: "Roteiro por cômodo" },
  { n: 3, nome: "Captura do cômodo" },
  { n: 4, nome: "Itens do cômodo" },
  { n: 5, nome: "Leitura automática" },
  { n: 6, nome: "Conferência da outra parte" },
  { n: 7, nome: "Divergência" },
  { n: 8, nome: "Registro final" },
] as const;

export const TOTAL_TELAS = TELAS.length;

/** As capturas de referência (imagem + texto visível) — docs/capturas, como as do cadastro E1328. */
export const PASTA_CAPTURAS = "docs/capturas/f1-vistoria-guiada";

export const LARGURAS = [
  { largura: 390, altura: 844 },
  { largura: 1280, altura: 900 },
] as const;

export const rotaDoPrototipo = (n: number) => `/laboratorio/prototipos/vistoria-guiada/${n}`;

export function telaValida(v: string | undefined): number | null {
  if (!v || !/^\d+$/.test(v)) return null;
  const n = Number(v);
  return n >= 1 && n <= TOTAL_TELAS ? n : null;
}

export interface CapturaDoPrototipo {
  n: number;
  largura: number;
  altura: number;
  rota: string;
  arquivo: string;
}

export function capturasDoPrototipo(): CapturaDoPrototipo[] {
  return TELAS.flatMap((t) => LARGURAS.map((l) => ({ n: t.n, ...l, rota: rotaDoPrototipo(t.n), arquivo: `tela-${t.n}-${l.largura}.png` })));
}

/** As duas partes do ensaio — os únicos nomes de pessoa do protótipo. */
export const PESSOAS_DO_ENSAIO = ["Marina Costa", "Paulo Mendes"] as const;

/** O contrato de onde vem o momento da vistoria (C3: o momento não se escolhe, vem do contrato). */
export const CONTRATO = { codigo: "VN-2611-0087", momento: "Check-in", entrada: "10/12", estadia: "4 meses" } as const;

const F = "/images/imoveis/ube";
export const FOTO = {
  fachada: `${F}/ube-003-fachada.webp`,
  sala: `${F}/ube-003-sala.webp`,
  cozinha: `${F}/ube-003-cozinha.webp`,
  q1: `${F}/ube-003-quarto-1.webp`,
  q2: `${F}/ube-003-quarto-2.webp`,
  q3: `${F}/ube-003-quarto-3.webp`,
  banheiro: `${F}/ube-003-banheiro.webp`,
  quintal: `${F}/ube-003-quintal.webp`,
} as const;

/** Tela 2: o roteiro dos 8 cômodos. */
export const COMODOS = [
  { nome: "Fachada e entrada", foto: FOTO.fachada, estado: "feita", min: 3, itens: "4 de 4 itens" },
  { nome: "Sala", foto: FOTO.sala, estado: "feita", min: 6, itens: "9 de 9 itens" },
  { nome: "Cozinha", foto: FOTO.cozinha, estado: "curso", min: 7, itens: "4 de 11 itens" },
  { nome: "Quarto 1 (casal)", foto: FOTO.q1, estado: "fazer", min: 5, itens: "7 itens" },
  { nome: "Quarto 2", foto: FOTO.q2, estado: "fazer", min: 4, itens: "5 itens" },
  { nome: "Quarto 3 (escritório)", foto: FOTO.q3, estado: "fazer", min: 4, itens: "5 itens" },
  { nome: "Banheiro social", foto: FOTO.banheiro, estado: "fazer", min: 4, itens: "6 itens" },
  { nome: "Quintal e área de serviço", foto: FOTO.quintal, estado: "fazer", min: 3, itens: "3 itens" },
] as const;

/** Tela 3: as fotos obrigatórias da cozinha (recorte da foto do anúncio). */
export const OBRIGATORIAS = [
  { nome: "Bancada e pia", recorte: "scale-[2.6] origin-[28%_60%]", ok: true },
  { nome: "Fogão e forno", recorte: "scale-[2.6] origin-[8%_80%]", ok: true },
  { nome: "Geladeira", recorte: "scale-[2.6] origin-[94%_50%]", ok: false },
] as const;

/** Tela 4: os achados possíveis de um item e os itens da cozinha. As notas são da Marina, com as palavras dela. */
export const ACHADOS = ["OK", "Desgaste normal", "Sujeira", "Dano", "Falta", "Não verificado"] as const;
export type Achado = (typeof ACHADOS)[number];

export interface ItemDoComodo {
  nome: string;
  modo: "Testado" | "Observado";
  como: string;
  achado: Achado | null;
  notaDaParte?: string;
  recorte?: string;
  video?: boolean;
}

export const ITENS: ItemDoComodo[] = [
  { nome: "Torneira e pia", modo: "Testado", como: "Abrir a água por 10 s e olhar o sifão", achado: "OK", video: true },
  { nome: "Fogão 4 bocas", modo: "Testado", como: "Acender as 4 bocas no vídeo", achado: "OK", video: true },
  { nome: "Geladeira Consul 340 L", modo: "Testado", como: "Abrir, ver a luz e a borracha da porta", achado: "Desgaste normal", notaDaParte: "Borracha da porta gasta no canto de baixo, veda bem." },
  { nome: "Armário sob a pia", modo: "Observado", como: "Abrir as portas e fotografar o fundo", achado: "Dano", notaDaParte: "Fundo com mancha de umidade, cerca de 20 cm.", recorte: "scale-[2.6] origin-[36%_90%]" },
  { nome: "Exaustor", modo: "Testado", como: "Ligar nas duas velocidades", achado: null },
  { nome: "Filtro do exaustor", modo: "Observado", como: "Ver se está no lugar", achado: null },
];

/**
 * Tela 5: as sugestões da leitura automática. `leitura` descreve a APARÊNCIA, nunca a causa (C4); `correcaoDaParte` é a
 * correcção da Marina, com as palavras dela.
 */
export interface Sugestao {
  item: string;
  leitura: string;
  recorte: string;
  status: "confirmado" | "corrigido" | "aberto" | "novo";
  correcaoDaParte?: string;
}

export const SUGESTOES: Sugestao[] = [
  { item: "Micro-ondas Electrolux 20 L", leitura: "Sem marcas visíveis", recorte: "scale-[2.6] origin-[49%_40%]", status: "confirmado" },
  { item: "Escorredor de louça inox", leitura: "Sem marcas visíveis", recorte: "scale-[2.6] origin-[41%_54%]", status: "confirmado" },
  { item: "Cadeiras da mesa, 4", leitura: "Sem marcas visíveis", recorte: "scale-[2.6] origin-[82%_96%]", status: "corrigido", correcaoDaParte: "São 3 cadeiras, não 4. Uma está no quarto 3." },
  { item: "Bancada de granito", leitura: "Risco fino perto da pia, cerca de 5 cm", recorte: "scale-[2.6] origin-[86%_88%]", status: "aberto" },
  { item: "Cafeteira elétrica", leitura: "Não está no inventário do anúncio", recorte: "scale-[2.6] origin-[37%_52%]", status: "novo" },
];

/**
 * Tela 6: o que o Paulo confere. `leitura` é a linha do registro (achado da Marina + o que se vê, nunca a causa: C4);
 * `notaDaParte` é a contestação do Paulo, com as palavras dele.
 */
export interface ItemDaConferencia {
  item: string;
  leitura: string;
  recorte: string;
  estado: "aceito" | "contestado" | "aberto";
  notaDaParte?: string;
}

export const CONFERENCIA: ItemDaConferencia[] = [
  { item: "Fogão 4 bocas", leitura: "OK · testado em vídeo", recorte: "scale-[2.6] origin-[8%_80%]", estado: "aceito" },
  { item: "Geladeira Consul 340 L", leitura: "Desgaste normal · borracha da porta gasta no canto de baixo", recorte: "scale-[2.6] origin-[94%_50%]", estado: "aceito" },
  {
    item: "Armário sob a pia",
    leitura: "Dano · mancha escura no fundo, cerca de 20 cm",
    recorte: "scale-[2.6] origin-[36%_90%]",
    estado: "contestado",
    notaDaParte: "A mancha é antiga e seca, de antes da reforma de 2024. Não há vazamento: mando a foto de hoje de manhã.",
  },
  { item: "Filtro do exaustor", leitura: "Falta · observado", recorte: "scale-[2.6] origin-[12%_26%]", estado: "aberto" },
];

/** O total de itens do inventário: a soma do roteiro da tela 2 (Pista 3: um só número em todas as telas). */
export const TOTAL_ITENS = COMODOS.reduce((t, c) => t + Number(/(\d+) itens$/.exec(c.itens)![1]), 0);

/** Tela 8: o resumo e os achados do registro final. */
export const RESUMO_FINAL = [
  { k: "Cômodos", v: "8" },
  { k: "Fotos", v: "52" },
  { k: "Vídeo do percurso", v: "11 min" },
  { k: "Itens", v: String(TOTAL_ITENS) },
] as const;

export const ACHADOS_FINAIS: { k: Achado; v: number }[] = [
  { k: "OK", v: 42 },
  { k: "Desgaste normal", v: 4 },
  { k: "Sujeira", v: 1 },
  { k: "Dano", v: 1 },
  { k: "Falta", v: 1 },
  { k: "Não verificado", v: 1 },
];
