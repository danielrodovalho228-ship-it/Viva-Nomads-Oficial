/*
  E1471, fatia 4 (ferramentas do proprietário, mockups aprovados pelo Daniel em 12/12/2026): comparar casas e o Preço
  justo de cada casa. PURO. O selo é o do motor (comparador-airbnb/comparacao.ts: decidirSelo, o dado vale
  DIAS_DADO_VALIDO dias, a reconsulta é semanal): aqui só se diz, por casa, o estado que o motor já decidiu — nenhuma
  regra nova.
*/
import { decidirSelo, DIAS_DADO_VALIDO, type EntradaSelo, type EstadoSelo } from "../comparador-airbnb/comparacao.ts";
import { dataBRT, diaBRT } from "../datas-brasilia.ts";
import { formatBRL } from "../utils.ts";
import { seisMesesDeGanhos, type ContratoParaGanhos } from "./dia-a-dia.ts";

const DIA_MS = 86_400_000;
const brl = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" }).replace(/\u00a0/g, " ");

export interface PrecoJustoDaCasa {
  estado: EstadoSelo;
  selo: boolean;
  /** Com o selo: o último dia em que o dado da consulta ainda vale (aaaa-mm-dd). */
  validoAte: string | null;
  /** Dias inteiros desde a última consulta ao Airbnb (null sem consulta). */
  diasDesdeConsulta: number | null;
  /** A frase da casa. */
  texto: string;
}

export function precoJustoDaCasa(e: EntradaSelo | null, agora: Date): PrecoJustoDaCasa {
  const d = decidirSelo(e, agora);
  const consultado = e?.consultadoEm ? Date.parse(e.consultadoEm) : NaN;
  const dias = Number.isFinite(consultado) ? Math.max(0, Math.floor((agora.getTime() - consultado) / DIA_MS)) : null;
  const base = { estado: d.estado, selo: d.selo, validoAte: null as string | null, diasDesdeConsulta: dias };
  switch (d.estado) {
    case "justo": {
      const fim = consultado + DIAS_DADO_VALIDO * DIA_MS;
      return { ...base, validoAte: diaBRT(fim), texto: `Selo válido até ${dataBRT(fim)}. A consulta ao Airbnb se repete toda semana.` };
    }
    case "acima":
      return { ...base, texto: `Sem o selo: 30 noites no Airbnb saem por ${brl(d.avisoDono!.valorAirbnb)}. Para ganhar o selo, o total por mês precisa ficar até ${brl(d.avisoDono!.ate)}.` };
    case "suspenso": {
      // O motor suspende depois de DIAS_DADO_VALIDO dias (então nunca "há 1 dia"); entre 14 e 15 dias o dia inteiro ainda
      // é 14, e a frase não pode dizer "há 14 dias … vale 14 dias". Sem data legível, a frase diz isso (nunca "há null").
      const fim = `O selo fica suspenso até a próxima consulta: o dado vale ${DIAS_DADO_VALIDO} dias.`;
      if (dias == null) return { ...base, texto: `A data da última consulta ao Airbnb não é válida. ${fim}` };
      const ha = dias <= DIAS_DADO_VALIDO ? `mais de ${DIAS_DADO_VALIDO}` : `${dias}`;
      return { ...base, texto: `A última consulta ao Airbnb foi há ${ha} dias. ${fim}` };
    }
    case "bloqueado":
      return { ...base, texto: "O anúncio do Airbnb não confere com esta casa (cidade ou quartos). Confira o link na edição do anúncio." };
    case "sem_dado":
      return { ...base, texto: "Ainda sem a comparação: a consulta ao Airbnb está pendente ou o calendário de lá não tem 30 noites livres." };
    default:
      return { ...base, texto: "Sem o link do anúncio no Airbnb: cole-o na edição do anúncio para comparar." };
  }
}

/** A leitura do Preço justo como a tela a recebe: o mapa lido, a leitura que falhou, ou a chave desligada (nada lido). */
export type LeituraPrecoJusto = ReadonlyMap<string, EntradaSelo> | "falhou" | "desligada";

/** O que a coluna mostra quando a leitura falhou: um traço, nunca "sem link". */
export const TRACO_SEM_LEITURA = "—";

export interface PrecoJustoNaTela {
  estado: EstadoSelo | "indisponivel";
  selo: boolean;
  texto: string;
}

export interface TelaComparar<T> {
  vazio: boolean;
  umaCasa: boolean;
  colunaPJ: boolean;
  aviso: boolean;
  linhas: { casa: T; pj: PrecoJustoNaTela | null }[];
}

/** Só se lê o Preço justo com a chave ligada e alguma casa para comparar. */
export function deveLerPrecoJusto(chave: boolean, nCasas: number): boolean {
  return chave && nCasas > 0;
}

/**
 * A leitura do Preço justo como a tela a recebe (remordida do #4676, G2/G3): com a chave desligada, "desligada" e nada é
 * lido; sem casas, o mapa vazio sem ler; uma leitura que lança vira "falhou" (o aviso), nunca o mapa vazio (= "sem link").
 */
export async function lerPrecoJustoParaTela(
  chave: boolean,
  ids: string[],
  ler: (ids: string[]) => Promise<ReadonlyMap<string, EntradaSelo>>,
): Promise<LeituraPrecoJusto> {
  if (!chave) return "desligada";
  if (!deveLerPrecoJusto(chave, ids.length)) return new Map();
  try {
    return await ler(ids);
  } catch {
    return "falhou";
  }
}

/**
 * Todas as decisões da tela Comparar casas (a página só desenha): sem casas, uma casa, a coluna do Preço justo (só com a
 * chave), o aviso de leitura que falhou (cada casa com o traço, sem selo) e, lida, o estado do motor em cada casa.
 */
export function telaComparar<T extends { id: string }>(casas: readonly T[], leitura: LeituraPrecoJusto, agora: Date): TelaComparar<T> {
  const colunaPJ = leitura !== "desligada";
  const aviso = leitura === "falhou" && casas.length > 0;
  const linhas = casas.map((casa) => {
    if (leitura === "desligada") return { casa, pj: null };
    if (leitura === "falhou") return { casa, pj: { estado: "indisponivel" as const, selo: false, texto: TRACO_SEM_LEITURA } };
    const r = precoJustoDaCasa(leitura.get(casa.id) ?? null, agora);
    return { casa, pj: { estado: r.estado, selo: r.selo, texto: r.texto } };
  });
  return { vazio: casas.length === 0, umaCasa: casas.length === 1, colunaPJ, aviso, linhas };
}

/** Só as casas publicadas (ativas ou pausadas) entram; o rascunho ainda não tem preço para comparar. */
export function casasParaComparar<T extends { status: string }>(imoveis: readonly T[]): T[] {
  return imoveis.filter((p) => p.status !== "draft");
}

export const SEM_CASAS = {
  titulo: "Nenhuma casa para comparar ainda",
  texto: "Quando você anunciar, as suas casas aparecem aqui lado a lado: o total por mês, os quartos e o selo Preço justo de cada uma.",
  acao: "Anunciar imóvel",
} as const;

export const UMA_CASA = "Com a segunda casa, a comparação fica lado a lado.";


/*
  E1471 F6+, tela 9 do mockup: o que cada casa rendeu por mês nos últimos 6 meses — a média dos aluguéis registrados
  (seisMesesDeGanhos, a regra dos 6 meses de Ganhos) de cada casa. null = os pagamentos não se leram.
*/
export const NOTA_FONTE_COMPARAR = "Só as suas casas, com os seus números. Nada de médias de outras pessoas.";

export function mediaSeisMesesPorCasa(
  contratos: readonly (ContratoParaGanhos & { propertyId: string })[] | null,
  ids: readonly string[],
  hojeISO: string,
): Map<string, number> | null {
  if (!contratos) return null;
  return new Map(
    ids.map((id) => {
      const meses = seisMesesDeGanhos(contratos.filter((c) => c.propertyId === id), hojeISO);
      return [id, Math.round(meses.reduce((s, m) => s + m.valor, 0) / meses.length)];
    }),
  );
}

/** "Onde ganha mais": a casa de maior média. Só com 2 casas ou mais e alguma receita; senão, null. */
export function ondeGanhaMais(casas: readonly { id: string; title: string }[], medias: ReadonlyMap<string, number> | null): string | null {
  if (!medias || casas.length < 2) return null;
  const melhor = [...casas].sort((a, b) => (medias.get(b.id) ?? 0) - (medias.get(a.id) ?? 0))[0];
  const v = medias.get(melhor.id) ?? 0;
  return v > 0 ? `${melhor.title}: ${formatBRL(v)} por mês, em média, nos últimos 6 meses.` : null;
}

/* E1471 F6+, tela 10 do mockup: o estado de cada casa em palavras, a comparação que o dono pode fazer e a nota. */
export const NOTA_CONFIANCA_PJ = "Se a consulta mostrar o Airbnb mais barato, o selo cai. É isso que o torna de confiança.";

export function rotuloDoSelo(selo: boolean): string {
  return selo ? "Selo ativo" : "Sem selo";
}

/** A primeira casa que o dono resolve na edição do anúncio: sem o link do Airbnb ou com o link que não confere. */
export function comparacaoAFazer(casas: readonly { id: string; title: string; estado: EstadoSelo }[]): { texto: string; href: string } | null {
  const c = casas.find((x) => x.estado === "sem_link" || x.estado === "bloqueado");
  return c ? { texto: `Fazer a comparação de ${c.title}`, href: `/dashboard/imoveis/${c.id}/editar` } : null;
}

/*
  E1471 F6+, tela 9 na forma do mockup (veredito DEFEITO da Pista 4 à F6, 7717579466: "a tela 9 está em tabela"): uma
  lista, não uma tabela. Cada casa com o nome, uma barra e "R$ X por mês". A barra mede a média dos 6 meses contra a
  maior das casas; a maior vai a 92% da largura e leva a cor forte, como no mockup. Sem leitura dos pagamentos, sem
  barra e com o traço; uma casa sem receita fica com a barra vazia.
*/
export const LARGURA_MAIOR_BARRA = 92;

export interface BarraDaCasa {
  id: string;
  /** Largura da barra, em % (0 a LARGURA_MAIOR_BARRA). null = os pagamentos não se leram. */
  largura: number | null;
  /** A casa de maior média (a cor forte do mockup). */
  maior: boolean;
  /** "R$ X por mês", ou o traço sem leitura. */
  valor: string;
}

export function barrasComparar(casas: readonly { id: string }[], medias: ReadonlyMap<string, number> | null): BarraDaCasa[] {
  if (!medias) return casas.map((c) => ({ id: c.id, largura: null, maior: false, valor: TRACO_SEM_LEITURA }));
  const maximo = Math.max(0, ...casas.map((c) => medias.get(c.id) ?? 0));
  return casas.map((c) => {
    const v = medias.get(c.id) ?? 0;
    return {
      id: c.id,
      largura: maximo > 0 ? Math.round((v / maximo) * LARGURA_MAIOR_BARRA) : 0,
      maior: maximo > 0 && v === maximo,
      valor: `${formatBRL(v)} por mês`,
    };
  });
}
