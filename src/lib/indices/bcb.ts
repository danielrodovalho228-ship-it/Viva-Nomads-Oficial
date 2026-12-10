/*
  E1362 (perna do CDI, ORDEM-DUET-2212) — os índices do simulador vêm da API pública e gratuita do Banco Central (SGS, sem
  chave). Nada de taxa escrita à mão: cada valor sai da resposta da série, sem arredondar, com a data da série e a fonte.
  Se a API falhar, vale o último valor conhecido NESTE processo, com a data dele e marcado como tal; sem nenhum, o índice
  fica de fora (a tela segue com o campo à mão) — a leitura nunca lança.
  Séries (SGS):
    - CDI: 4389, taxa DI anualizada base 252 (% ao ano), diária;
    - IPCA: 13522, acumulado em 12 meses (%), mensal;
    - IGP-M: 189, variação mensal (%); o acumulado em 12 meses é o produto das 12 últimas variações, e o método vai junto.
  O E1367 (tabela oficial de taxas por ano e frase fiscal) fica fora desta perna, à espera do parecer do contabilista.
  Trava: e1362-indices-bcb.test.ts.
*/

export type ChaveIndice = "cdi" | "ipca" | "igpm";

type Serie = {
  codigo: number;
  nome: string;
  unidade: string;
  /** Quantos pontos a leitura pede (o IGP-M pede 12 para somar o ano). */
  pontos: number;
  periodicidade: "diaria" | "mensal";
};

export const SERIES_INDICES: Record<ChaveIndice, Serie> = {
  cdi: { codigo: 4389, nome: "CDI", unidade: "% ao ano", pontos: 1, periodicidade: "diaria" },
  ipca: { codigo: 13522, nome: "IPCA", unidade: "% em 12 meses", pontos: 1, periodicidade: "mensal" },
  igpm: { codigo: 189, nome: "IGP-M", unidade: "% em 12 meses", pontos: 12, periodicidade: "mensal" },
};

export const FONTE_BCB = "Banco Central do Brasil (SGS)";

export function urlSgs(codigo: number, ultimos: number): string {
  return `https://api.bcb.gov.br/dados/serie/bcdata.sgs.${codigo}/dados/ultimos/${ultimos}?formato=json`;
}

export type PontoSgs = { data: string; valor: number; valorTexto: string };

const DATA_SGS = /^\d{2}\/\d{2}\/\d{4}$/;
const NUMERO_SGS = /^-?\d+(\.\d+)?$/;

/** Os pontos de uma resposta do SGS ([{data:"dd/mm/aaaa", valor:"14.90"}]), ou null se vier vazia ou mal formada. */
export function lerPontosSgs(json: unknown): PontoSgs[] | null {
  if (!Array.isArray(json) || json.length === 0) return null;
  const pontos: PontoSgs[] = [];
  for (const p of json) {
    if (!p || typeof p !== "object") return null;
    const { data, valor } = p as { data?: unknown; valor?: unknown };
    if (typeof data !== "string" || !DATA_SGS.test(data)) return null;
    if (typeof valor !== "string" || !NUMERO_SGS.test(valor.trim())) return null;
    pontos.push({ data, valor: Number(valor), valorTexto: valor.trim().replace(".", ",") });
  }
  return pontos;
}

/** Acumulado (%) das 12 últimas variações mensais, por juros compostos; null com menos de 12. */
export function acumuladoDoze(pontos: PontoSgs[]): number | null {
  if (pontos.length < 12) return null;
  const fator = pontos.slice(-12).reduce((f, p) => f * (1 + p.valor / 100), 1);
  return (fator - 1) * 100;
}

export type Indice = {
  chave: ChaveIndice;
  nome: string;
  valor: number;
  /** O valor como a série o publica (vírgula decimal); no IGP-M, o acumulado com 2 casas. */
  valorTexto: string;
  /** A data do ponto da série (dd/mm/aaaa); nas mensais, o 1.º dia do mês de referência. */
  data: string;
  unidade: string;
  periodicidade: Serie["periodicidade"];
  serie: number;
  fonte: string;
  url: string;
  metodo?: string;
  /** true quando a API falhou e este é o último valor conhecido. */
  deMemoria: boolean;
};

export type Memoria = Partial<Record<ChaveIndice, Indice>>;
/** Lê uma URL e devolve o JSON (ou lança). */
export type Leitor = (url: string) => Promise<unknown>;

function mesAno(data: string): string {
  return data.slice(3);
}

function indiceDe(chave: ChaveIndice, json: unknown): Indice | null {
  const s = SERIES_INDICES[chave];
  const pontos = lerPontosSgs(json);
  if (!pontos) return null;
  const base = { chave, nome: s.nome, unidade: s.unidade, periodicidade: s.periodicidade, serie: s.codigo, fonte: FONTE_BCB, url: urlSgs(s.codigo, s.pontos), deMemoria: false };
  const ultimo = pontos[pontos.length - 1];
  if (s.pontos === 1) return { ...base, valor: ultimo.valor, valorTexto: ultimo.valorTexto, data: ultimo.data };
  const acc = acumuladoDoze(pontos);
  if (acc === null) return null;
  const doze = pontos.slice(-12);
  return {
    ...base,
    valor: acc,
    valorTexto: acc.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
    data: ultimo.data,
    metodo: `acumulado das 12 variações mensais de ${mesAno(doze[0].data)} a ${mesAno(ultimo.data)}`,
  };
}

/** Lê os três índices. Nunca lança: o que falhar usa a memória (marcada) ou entra em `faltando`. Atualiza a memória. */
export async function lerIndices(ler: Leitor, memoria: Memoria): Promise<{ indices: Indice[]; faltando: ChaveIndice[] }> {
  const chaves = Object.keys(SERIES_INDICES) as ChaveIndice[];
  const lidos = await Promise.all(
    chaves.map(async (chave) => {
      const s = SERIES_INDICES[chave];
      try {
        return indiceDe(chave, await ler(urlSgs(s.codigo, s.pontos)));
      } catch {
        return null;
      }
    }),
  );
  const indices: Indice[] = [];
  const faltando: ChaveIndice[] = [];
  chaves.forEach((chave, k) => {
    const novo = lidos[k];
    if (novo) {
      memoria[chave] = novo;
      indices.push(novo);
      return;
    }
    const velho = memoria[chave];
    if (velho) indices.push({ ...velho, deMemoria: true });
    else faltando.push(chave);
  });
  return { indices, faltando };
}

/** O texto que a tela mostra: valor, data da série e fonte, sempre juntos. */
export function rotuloIndice(i: Indice): string {
  const quando = i.periodicidade === "mensal" ? `referência ${mesAno(i.data)}` : `dado de ${i.data}`;
  const metodo = i.metodo ? `, ${i.metodo}` : "";
  const memoria = i.deMemoria ? " — último valor conhecido (o Banco Central não respondeu agora)" : "";
  return `${i.nome}: ${i.valorTexto}${i.unidade} — ${quando} (${i.fonte}, série ${i.serie}${metodo})${memoria}`;
}

/** Leitor de produção: fetch com cache de 6 h no servidor e prazo de 8 s. */
export const leitorHttp: Leitor = async (url) => {
  const r = await fetch(url, { headers: { accept: "application/json" }, signal: AbortSignal.timeout(8000), next: { revalidate: 21600 } } as RequestInit);
  if (!r.ok) throw new Error(`SGS ${r.status}`);
  return r.json();
};

/** A memória do processo: o último valor bom de cada índice. */
export const memoriaDoProcesso: Memoria = {};
