/*
  E1425, destinos do menu (mockup menu-destinos-celular, tela 7): a linha da ocupação no cartão de Meus imóveis. PURO.
  Sem conta nova: as faixas são as da leitura do E1298 (lerOcupacao) e o "Livre…" é o rótulo do cartão da busca
  (rotuloLivreNoCartao, E1306), sobre as mesmas faixas. "Ocupada até" só com estadia (tipo "ocupado": contrato que ocupa
  ou agenda importada) a cobrir hoje; estadias encostadas contam como uma. O bloqueio do dono só empurra o "Livre…".
*/
import { rotuloLivreNoCartao } from "../cartao-modelo.ts";
import { somarDias } from "../busca/datas-flexiveis.ts";

export interface FaixaDaOcupacao {
  inicio: string;
  fim: string;
  tipo: "ocupado" | "bloqueado";
}

const diaDeBrasilia = (d: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
const dataBR = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`;

/** O último dia da estadia que cobre hoje (com as encostadas), ou null se hoje ninguém mora lá. */
function ocupadaAte(faixas: readonly FaixaDaOcupacao[], hoje: string): string | null {
  const estadias = faixas.filter((f) => f.tipo === "ocupado").sort((a, b) => a.inicio.localeCompare(b.inicio));
  const agora = estadias.find((f) => f.inicio <= hoje && hoje <= f.fim);
  if (!agora) return null;
  let fim = agora.fim;
  for (const f of estadias) if (f.inicio >= agora.inicio && f.inicio <= somarDias(fim, 1) && f.fim > fim) fim = f.fim;
  return fim;
}

export function linhaDaOcupacao(
  casa: { availableFrom?: string | null; minPeriodDays?: number | null },
  faixas: readonly FaixaDaOcupacao[],
  hoje: Date = new Date(),
): string | null {
  const ate = ocupadaAte(faixas, diaDeBrasilia(hoje));
  const livre = rotuloLivreNoCartao({ ...casa, bloqueios: faixas.map(({ inicio, fim }) => ({ inicio, fim })), ocupacaoConferida: true }, hoje);
  const partes = [ate ? `Ocupada até ${dataBR(ate)}.` : null, livre ? `${livre}.` : null].filter(Boolean);
  return partes.length ? partes.join(" ") : null;
}

/** Prova das 18h (13/12): na casa no ar, a disponibilidade do cartão sai só da linha da ocupação (estadias de verdade); o bloco
 *  do preço não repete a data declarada, que diria "Disponível agora" com a casa ocupada. Rascunho e pausado não têm linha
 *  da ocupação e seguem com a data declarada. */
export function disponivelDoPrecoNoCartaoDoDono(status: string, disponivel: string | null): string | null {
  return status === "active" ? null : disponivel;
}
