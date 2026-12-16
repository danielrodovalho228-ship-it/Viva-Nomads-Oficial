/*
  E1328 (Cadastro v2, etapa A) — os DADOS DE ENSAIO do protótipo das telas do cadastro. PURO.
  Regra de fidelidade (coordenador, 04/12, secção 1, ponto 3): o protótipo e a tela real usam os MESMOS dados. Este
  ficheiro é a fonte: na QA da construção (etapas C a E), a tela real abre com estes rascunhos e a captura dela compara-se
  com a captura aprovada do protótipo (diferença tolerada de 0,5%).
  Quatro estados por etapa, cada um com o seu endereço (?estado=): vazio, meio preenchido, com pendências e com erro.
  Fotos só do acervo da casa (public/images); nenhuma pessoa inventada, nenhuma imagem gerada.
*/
import { faltasDosDetalhes, fraseDaPendencia, MIN_FOTOS, prontidaoAnuncio, type FatosAnuncio } from "../../anuncio/prontidao.ts";
import { ITENS_CONFORTO } from "../../../config/conforto-minimo.ts";
import { DECLARACOES_VAZIAS, TEXTO_HABITAVEL, TEXTO_IPTU, declaracoesDoImovelOk, elegibilidadeDoCadastro, type DeclaracoesPasso10 } from "../../anuncio/requisitos-passo10.ts";
import { tipoEmCondominio } from "../../amenities.ts";
import { TIPOS_ASSISTENTE } from "../../anuncio/assistente-telas.ts";
import type { Operacao } from "../../anuncio/operacao.ts";
import { etapaDoItemProntidao, type IdEtapaAssistente } from "../../anuncio/assistente-dez-etapas.ts";

export const ETAPAS = [
  { n: 1, nome: "Tipo" },
  { n: 2, nome: "Fotos" },
  { n: 3, nome: "Endereço" },
  { n: 4, nome: "Detalhes" },
  { n: 5, nome: "Comodidades" },
  { n: 6, nome: "Regras" },
  { n: 7, nome: "Título e descrição" },
  { n: 8, nome: "Preço" },
  { n: 9, nome: "Disponibilidade" },
  { n: 10, nome: "Revisão" },
] as const;

export const TOTAL_ETAPAS = ETAPAS.length;

/**
 * E1436 (fatia 1): as pendências vêm da função única, já na ordem nova (etapas 1..10 do E1436). O protótipo do Cadastro v2
 * guarda os seus 10 passos; o "Resolver" de cada etapa nova leva ao passo do protótipo onde ela se resolve (os Documentos
 * e a Revisão, no Passo 10 do protótipo).
 */
export const PASSO_DO_PROTOTIPO: Record<IdEtapaAssistente, number> = {
  tipo: 1,
  fotos: 2,
  endereco: 3,
  detalhes: 4,
  regras: 6,
  descricao: 7,
  preco: 8,
  disponibilidade: 9,
  documentos: 10,
  revisao: 10,
};

export const ESTADOS = ["vazio", "meio", "pendencias", "erro"] as const;
export type Estado = (typeof ESTADOS)[number];

/** O Passo 5 tem três partes (E1325): quartos e camas, o padrão mínimo, os extras. */
export const PARTES_PASSO5 = [
  { n: 1, nome: "Quartos e camas" },
  { n: 2, nome: "Padrão mínimo" },
  { n: 3, nome: "Extras" },
] as const;

/** O endereço de uma etapa do protótipo, num estado (Passo 5: a parte). */
export const rotaDoPrototipo = (n: number, estado: Estado, parte?: number | null) =>
  `/laboratorio/prototipos/cadastro/${n}?estado=${estado}${parte ? `&parte=${parte}` : ""}`;

export function etapaValida(v: string | undefined): number | null {
  const n = Number(v);
  return Number.isInteger(n) && n >= 1 && n <= TOTAL_ETAPAS ? n : null;
}

export function estadoValido(v: string | undefined): Estado {
  return (ESTADOS as readonly string[]).includes(v ?? "") ? (v as Estado) : "vazio";
}

export function parteValida(v: string | undefined): 1 | 2 | 3 {
  const n = Number(v);
  return n === 2 || n === 3 ? n : 1;
}

/** Os tipos do Passo 1, cada um com a foto real do acervo (public/images/imoveis). */
/** Os nove tipos do Passo 1: a MESMA lista do assistente real (ordem, rótulos e fotos do desenho aprovado). */
export const TIPOS_ENSAIO = TIPOS_ASSISTENTE;

/** As 8 fotos do imóvel de ensaio (o acervo de exemplo da casa, public/images/imoveis/ube). */
export const FOTOS_ENSAIO = [
  "/images/imoveis/ube/ube-001-sala.webp",
  "/images/imoveis/ube/ube-001-quarto-1.webp",
  "/images/imoveis/ube/ube-001-cozinha.webp",
  "/images/imoveis/ube/ube-001-home-office.webp",
  "/images/imoveis/ube/ube-001-quarto-2.webp",
  "/images/imoveis/ube/ube-001-banheiro.webp",
  "/images/imoveis/ube/ube-001-varanda.webp",
  "/images/imoveis/ube/ube-001-fachada.webp",
] as const;

export const MINIMO_FOTOS = MIN_FOTOS;

export type TipoCamaEnsaio = "casal" | "queen" | "king" | "solteiro" | "beliche" | "sofa_cama";

export interface RascunhoEnsaio {
  tipo: string | null;
  fotos: string[];
  endereco: { cep: string; rua: string; numero: string; complemento: string; bairro: string; cidade: string; uf: string };
  quartos: number;
  banheiros: number;
  areaM2: number;
  pessoas: number;
  vagas: number;
  /** 5.1: as camas de cada quarto declarado (um item por quarto). */
  camas: { tipo: TipoCamaEnsaio; qtd: number }[][];
  /** 5.2: as chaves do padrão mínimo confirmadas (config/conforto-minimo.ts). */
  padraoMinimo: string[];
  /** 5.2: a velocidade da internet em Mbps (null = por responder) e a declaração "sem câmeras dentro" (W-1). */
  internetMbps: number | null;
  semCamerasInterior: boolean;
  /**
   * 5.2: o resto da ficha "o que tem dentro" (ar por quarto, roupa de cama e banho, cozinha, os solteiros que juntam)
   * respondido — obrigatório para publicar (E660; coordenador, decisão do #4425: aberto na 5.2 e na lista do que falta).
   */
  fichaRespondida: boolean;
  /** 5.3: os extras escolhidos (rótulos de lib/amenities.ts). */
  extras: string[];
  regras: { pets: boolean | null; criancas: boolean | null; fumar: boolean | null; festas: boolean | null; entrada: string | null };
  titulo: string;
  descricao: string;
  /** Mensal escolhido pelo dono. null = ainda não escolheu (W-3: nasce vazio). */
  preco: number | null;
  condominio: number;
  contas: number;
  /** "livre" = "Já está livre" marcado; data ISO; null = sem resposta (W-3). */
  disponivel: string | null;
  /** Os valores do real (OPERACOES): "own" | "subleased" | "managed"; null = por responder (W-3). */
  operacao: Operacao | null;
  /** As declarações do Passo 10 (IPTU, habitável, convenção), no formato do real; nada marcado de início (W-3). */
  declaracoes: DeclaracoesPasso10;
  identidade: "nao_enviada" | "em_conferencia" | "verificada" | "recusada";
  /** E1328 (decisão de 06/12): o documento do imóvel e o aceite do termo da IA, resolvidos no "Antes de publicar". */
  documento: "none" | "pending" | "approved" | "rejected";
  aceiteIa: boolean;
}

/** A sugestão de preço (W-3): texto ao lado do campo, nunca gravada sem o dono escrever ou carregar no botão. */
export const SUGESTAO_PRECO_ENSAIO = 2900;

/**
 * As declarações do Passo 10 (atestações do dono; ninguém as marca por ele). E1328 (decisão de 06/12, pela mesma regra
 * da lista — o protótipo desenha o que o real faz): os textos legais do real (requisitos-passo10.ts) e a convenção do
 * condomínio com as três respostas (Sim / Não sei / Não), só nos tipos em condomínio.
 */
export const DECLARACOES_ENSAIO = [
  { chave: "iptuOk", rotulo: TEXTO_IPTU },
  { chave: "habitavel", rotulo: TEXTO_HABITAVEL },
] as const;

const VAZIO: RascunhoEnsaio = {
  tipo: null,
  fotos: [],
  endereco: { cep: "", rua: "", numero: "", complemento: "", bairro: "", cidade: "", uf: "" },
  quartos: 0,
  banheiros: 0,
  areaM2: 0,
  pessoas: 0,
  vagas: 0,
  camas: [],
  padraoMinimo: [],
  internetMbps: null,
  semCamerasInterior: false,
  fichaRespondida: false,
  extras: [],
  regras: { pets: null, criancas: null, fumar: null, festas: null, entrada: null },
  titulo: "",
  descricao: "",
  preco: null,
  condominio: 0,
  contas: 0,
  disponivel: null,
  operacao: null,
  declaracoes: DECLARACOES_VAZIAS,
  identidade: "nao_enviada",
  documento: "none",
  aceiteIa: false,
};

const ENDERECO_ENSAIO = { cep: "38408-100", rua: "Rua Rio Grande do Norte", numero: "1200", complemento: "Apto 302", bairro: "Santa Mônica", cidade: "Uberlândia", uf: "MG" };

const MEIO: RascunhoEnsaio = {
  ...VAZIO,
  tipo: "apartamento",
  fotos: FOTOS_ENSAIO.slice(0, 5),
  endereco: ENDERECO_ENSAIO,
  quartos: 2,
  banheiros: 1,
  areaM2: 62,
  pessoas: 3,
  vagas: 1,
  camas: [[{ tipo: "casal", qtd: 1 }], []],
  padraoMinimo: ["cama_colchao", "agua_quente", "cozinha_basica", "iluminacao", "fechadura_entrada"],
  extras: ["Wi-Fi", "Mesa de trabalho"],
  regras: { pets: true, criancas: null, fumar: false, festas: null, entrada: null },
  titulo: "Apartamento mobiliado perto da UFU",
  descricao: "",
  disponivel: null,
};

const COMPLETO_MENOS_PENDENCIAS: RascunhoEnsaio = {
  ...MEIO,
  camas: [[{ tipo: "casal", qtd: 1 }], [{ tipo: "solteiro", qtd: 2 }]],
  padraoMinimo: [
    "cama_colchao",
    "roupa_cama_banho",
    "agua_quente",
    "cozinha_basica",
    "ventilacao_quartos",
    "iluminacao",
    "fechadura_entrada",
    "entrega_limpa",
    "internet_informada",
  ],
  internetMbps: 300,
  semCamerasInterior: true,
  fichaRespondida: true,
  extras: ["Wi-Fi", "Mesa de trabalho", "Cadeira ergonômica", "Máquina de lavar", "Ar-condicionado"],
  regras: { pets: true, criancas: true, fumar: false, festas: false, entrada: "Porteiro ou recepção" },
  descricao:
    "Dois quartos com cama de casal e duas de solteiro, sala com mesa de trabalho e internet de fibra. A dez minutos a pé do campus Santa Mônica da UFU.",
  preco: 2900,
  condominio: 220,
  contas: 150,
  disponivel: null,
  operacao: null,
  identidade: "em_conferencia",
};

/** O mesmo rascunho de ensaio, por estado. "erro" parte do meio preenchido; o erro de cada etapa vem de erroDaEtapa. */
export function rascunhoDoEstado(estado: Estado): RascunhoEnsaio {
  if (estado === "vazio") return VAZIO;
  if (estado === "meio" || estado === "erro") return MEIO;
  return COMPLETO_MENOS_PENDENCIAS;
}

export const ENTRADAS_ENSAIO = ["Porteiro ou recepção", "Chave com o proprietário", "Fechadura com senha", "Cofre de chaves"] as const;

/**
 * W-2 no protótipo: o que falta para publicar, agrupado por etapa. E1328 (decisão do coordenador de 06/12): a lista
 * vem da função única do assistente real (pendenciasParaPublicar) — o protótipo desenha o que ela devolve, com as
 * mesmas frases. Aqui só se traduz o rascunho de ensaio nos fatos que ela lê (fatosDoEnsaio).
 */
export function fatosDoEnsaio(r: RascunhoEnsaio): FatosAnuncio {
  const detalhesFaltam = faltasDosDetalhes(r.banheiros, r.areaM2);
  const quartosSemCama = r.camas.filter((c) => c.reduce((s, x) => s + x.qtd, 0) === 0).length + Math.max(0, r.quartos - r.camas.length);
  return {
    enderecoOk: !!(r.endereco.rua.trim() && r.endereco.bairro.trim() && r.endereco.cidade.trim()),
    detalhesOk: detalhesFaltam.length === 0,
    detalhesFaltam,
    // O ensaio não tem o período mínimo nem a escolha das contas: não entram na lista do protótipo.
    periodoOk: true,
    consumoOk: true,
    fotos: r.fotos.length,
    titulo: r.titulo,
    preco: r.preco ?? 0,
    garantiaOk: true,
    sublocacaoOk: true,
    privacidadeOk: r.semCamerasInterior,
    operacao: r.operacao,
    operacaoRespondida: r.operacao !== null,
    documento: r.documento,
    descricao: r.descricao,
    // A mesma regra do assistente (elegibilidadeDoCadastro + isEligible); o documento e a operação têm item próprio.
    qualificacaoOk: declaracoesDoImovelOk(
      elegibilidadeDoCadastro({ mobiliado: true, minimoDias: 30, operacaoDeclarada: true, documentoEnviado: true, emCondominio: tipoEmCondominio(r.tipo), declaracoes: r.declaracoes }),
    ),
    tipoEntradaOk: !!r.regras.entrada,
    internetOk: (r.internetMbps ?? 0) > 0,
    // A ficha "o que tem dentro": as camas de cada quarto e o resto da ficha (uma resposta no ensaio).
    fichaFaltam: quartosSemCama + (r.fichaRespondida ? 0 : 1),
    confortoFaltam: ITENS_CONFORTO.length - r.padraoMinimo.length,
    disponibilidadeOk: r.disponivel !== null,
    aceiteIaOk: r.aceiteIa,
    selo: false,
    video: false,
  };
}

/** No protótipo (10 passos do Cadastro v2), as comodidades seguem no Passo 5; na ordem do E1436 juntaram-se aos detalhes. */
const PASSO_DO_ITEM_NO_PROTOTIPO: Readonly<Record<string, number>> = { internet: 5, privacidade: 5, conforto: 5, ficha: 5 };

/**
 * O que falta, pelos passos do PROTÓTIPO: os itens e as frases são os da função única (a prontidão real, na ordem dela);
 * só o número do passo é o do protótipo (E1436: a ordem do real mudou, a do protótipo v2 não).
 */
export function pendenciasDoEnsaio(r: RascunhoEnsaio): Record<number, string[]> {
  const p: Record<number, string[]> = {};
  for (const item of prontidaoAnuncio(fatosDoEnsaio(r)).obrigatorios) {
    if (item.ok) continue;
    const n = PASSO_DO_ITEM_NO_PROTOTIPO[item.key] ?? PASSO_DO_PROTOTIPO[etapaDoItemProntidao(item.key).id];
    (p[n] ??= []).push(fraseDaPendencia(item));
  }
  return Object.fromEntries(Object.entries(p).sort(([a], [b]) => Number(a) - Number(b)));
}

export function totalDePendencias(p: Record<number, string[]>): number {
  return Object.values(p).reduce((s, l) => s + l.length, 0);
}

/** As capturas do protótipo (spec t2269): o mockup aprovado e, depois, a linha de base da trava de fidelidade. */
export const PASTA_CAPTURAS = "docs/capturas/e1328-cadastro-v2";
export const LARGURAS_CAPTURA = [
  { largura: 390, altura: 844 },
  { largura: 1440, altura: 900 },
] as const;

export interface Captura {
  n: number;
  parte: number | null;
  estado: Estado;
  largura: number;
  altura: number;
  arquivo: string;
  rota: string;
}

export function capturasDoPrototipo(): Captura[] {
  const lista: Captura[] = [];
  for (const e of ETAPAS)
    for (const partes of [e.n === 5 ? PARTES_PASSO5.map((p) => p.n) : [null]])
      for (const parte of partes)
        for (const estado of ESTADOS)
          for (const { largura, altura } of LARGURAS_CAPTURA) {
            const nome = `passo-${String(e.n).padStart(2, "0")}${parte ? `-${parte}` : ""}-${estado}-${largura}.png`;
            lista.push({ n: e.n, parte, estado, largura, altura, arquivo: nome, rota: rotaDoPrototipo(e.n, estado, parte) });
          }
  // 5.1 com a escolha do tipo da cama aberta (coordenador, 06/12: "Adicionar outra cama" abre a escolha; nada nasce escolhido).
  for (const { largura, altura } of LARGURAS_CAPTURA)
    lista.push({ n: 5, parte: 1, estado: "meio", largura, altura, arquivo: `passo-05-1-escolha-meio-${largura}.png`, rota: `${rotaDoPrototipo(5, "meio", 1)}&escolha=1` });
  return lista;
}
