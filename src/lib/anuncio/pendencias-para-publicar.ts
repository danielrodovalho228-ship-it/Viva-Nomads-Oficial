/*
  E1323 (PR 2, ORDEM-DUET-1903 e 1933): o que falta para publicar, agrupado por etapa — UMA função, pendenciasParaPublicar.
  A lista do Passo 10 (conferenciaAssistente), o "Para publicar, falta:" de cada etapa, o índice de passos, o editor e os
  cartões (Meus imóveis e Início: contagem e percentagem) leem daqui. Sem regra nova: os itens e a percentagem são os da
  prontidão; a etapa de cada item é a do mapa do assistente (etapaDoItemProntidao).
  A dobra (ORDEM-DUET-1933): o ajudante só-de-respostas do 4363 vive aqui dentro — com `respostas`, a função julga quem
  opera, a disponibilidade e o consumo (julgarRespostas: pedido OU rascunho; ilegível = nada respondido), põe esses três
  fatos na prontidão e devolve o que falta. A barreira do servidor, que não tem os outros fatos do anúncio, julga pelo
  mesmo passo (recusaDasRespostas → julgarRespostas). PURO.
*/
import { prontidaoAnuncio, type FatosAnuncio, type Prontidao } from "./prontidao.ts";
import { ETAPAS_ASSISTENTE, etapaDoItemProntidao, type IdEtapaAssistente } from "./assistente-dez-etapas.ts";
import { julgarRespostas, type EntradaDasRespostas, type RespostaJulgada } from "./nada-nasce-decidido.ts";

export interface EtapaComPendencias {
  /** 1..10, como "Passo N de 10". */
  n: number;
  id: IdEtapaAssistente;
  titulo: string;
  /** O que falta nesta etapa, nas palavras da prontidão (vazio quando nada). */
  faltam: string[];
}

export interface PendenciasParaPublicar {
  /** As dez etapas, na ordem do assistente (índice = posição 0..9). */
  etapas: EtapaComPendencias[];
  /** Quantos itens faltam (a soma das etapas). */
  total: number;
  /** A percentagem da prontidão. */
  pct: number;
  podePublicar: boolean;
  /** A primeira etapa (1..10) com pendência; null quando nada falta. */
  primeiraEtapa: number | null;
  /** As respostas por dar (quem opera, disponibilidade, consumo), na ordem da recusa do servidor. */
  respostas: RespostaJulgada[];
  /** A prontidão de onde tudo isto saiu (o editor e o Passo 10 leem o resto dela). */
  prontidao: Prontidao;
}

const ORDEM_DAS_RESPOSTAS: readonly RespostaJulgada[] = ["operacao", "disponibilidade", "consumo"];

/** Os três fatos da prontidão a partir das respostas por dar; o publicado não os tem (a coluna conta). */
export function fatosDasRespostas(porDar: readonly RespostaJulgada[], jaPublicado: boolean): Partial<FatosAnuncio> {
  if (jaPublicado) return {};
  return { operacaoRespondida: !porDar.includes("operacao"), disponibilidadeOk: !porDar.includes("disponibilidade"), consumoOk: !porDar.includes("consumo") };
}

export type EntradaDasPendencias = Prontidao | { fatos: FatosAnuncio; respostas?: EntradaDasRespostas };

export function pendenciasParaPublicar(entrada: EntradaDasPendencias): PendenciasParaPublicar {
  const p =
    "obrigatorios" in entrada
      ? entrada
      : prontidaoAnuncio(entrada.respostas ? { ...entrada.fatos, ...fatosDasRespostas(julgarRespostas(entrada.respostas), entrada.respostas.jaPublicado) } : entrada.fatos);
  const etapas: EtapaComPendencias[] = ETAPAS_ASSISTENTE.map((e) => ({ n: e.n, id: e.id, titulo: e.titulo, faltam: [] }));
  for (const item of p.obrigatorios) {
    if (item.ok) continue;
    etapas[etapaDoItemProntidao(item.key).n - 1].faltam.push(item.detalhe ? `${item.label} (${item.detalhe})` : item.label);
  }
  const total = etapas.reduce((n, e) => n + e.faltam.length, 0);
  const porDar = new Set(p.obrigatorios.filter((o) => !o.ok).map((o) => o.key));
  return {
    etapas,
    total,
    pct: p.pct,
    podePublicar: p.podePublicar,
    primeiraEtapa: etapas.find((e) => e.faltam.length > 0)?.n ?? null,
    respostas: ORDEM_DAS_RESPOSTAS.filter((r) => porDar.has(r)),
    prontidao: p,
  };
}
