import { formatBRL } from "./utils.ts";
import { hojeEmBrasilia } from "./datas-brasilia.ts";
import { formatBRLExato } from "./precos.ts";
import { statusDisponibilidade } from "./imovel-pagina.ts";
import { resumoEmMeses, rotuloPreco } from "./cartao-preco.ts";

/**
 * Barra fixa do celular na página do imóvel (ordem aa421902, UX1; Prompt 41): valor por mês + total pela duração
 * escolhida ("R$ X/mês · R$ Y em N meses"; N = 1 → só "/mês", a mesma regra do cartão em cartao-preco.ts) e o
 * botão principal "Solicitar". Lógica pura, testável.
 */
export interface BarraFixaImovel {
  visivel: boolean;
  estado: "candidatar" | "candidatou";
  /** Anúncio de exemplo: as ações abrem o fluxo em demonstração, sem gravar nada. */
  demonstracao: boolean;
  /** "R$ X" (o total do mês, o mesmo número do cartão de preço). */
  valor: string;
  /** "R$ X/mês". */
  mes: string;
  /** "R$ Y em N mês/meses" (com N = 1: "R$ Y em 1 mês"); null só sem preço válido. */
  estadia: string | null;
  linha: string;
  /** "Disponível agora" / "Disponível a partir de dd/mm" (ordem d943f893); E1322: null sem data declarada. */
  status: string | null;
}

export function barraFixaImovel(p: {
  monthlyPrice: number;
  /** Custo total do mês (calcularTotalMensal); sem ele, o valor mensal. */
  totalMensal?: number;
  /** Meses da estadia (mesesDoCartao: a duração da busca ou a estadia mínima); padrão 1. */
  meses?: number;
  /** E254-A: o total do período pela função do anúncio (estadiaDoImovel, com a limpeza de saída); sem ele, mês × meses. */
  totalPeriodo?: number | null;
  /**
   * I3 (regra final + delta 2): o MESMO texto do total da caixa de preço e do cartão (totalDaPagina) — sem datas
   * "Total por N meses: R$ X", com datas "Total por N dias: R$ X". Quando vem, manda sobre o resto.
   */
  textoDoTotal?: string | null;
  /** E562 (telas): dias exatos da seleção; com eles (e o totalPeriodo em dias) a barra diz "R$ Y em 43 dias". */
  dias?: number | null;
  exemplo: boolean;
  candidatouSe: boolean;
  availableFrom?: string;
  /** AAAA-MM-DD; padrão = hoje. */
  hoje?: string;
}): BarraFixaImovel {
  const precoValido = Number.isFinite(p.monthlyPrice) && p.monthlyPrice > 0;
  const total = p.totalMensal && p.totalMensal > 0 ? p.totalMensal : p.monthlyPrice;
  const preco = precoValido ? rotuloPreco({ mensal: total, meses: p.meses ?? 1 }) : null;
  return {
    // Exemplo também mostra a barra (estado de demonstração, nada é enviado).
    visivel: precoValido,
    demonstracao: p.exemplo,
    estado: p.candidatouSe ? "candidatou" : "candidatar",
    valor: precoValido ? formatBRL(total) : "",
    mes: preco?.mes ?? "",
    estadia: precoValido && p.textoDoTotal
      ? p.textoDoTotal
      : precoValido && p.dias && p.dias > 0 && p.totalPeriodo != null
      ? `${formatBRLExato(p.totalPeriodo)} em ${p.dias} ${p.dias === 1 ? "dia" : "dias"}`
      // E777/E744: o total do período é sempre "R$ Y em N mês/meses" — com 1 mês também ("R$ Y em 1 mês"); "/mês" só acompanha o mensal.
      // E756: o total vem da regra única (estadiaDoImovel, com as limpezas únicas) também com 1 mês; sem ele, o total do mês.
      // I3 (regra final): sem datas, o mesmo "Total por N meses" da caixa de preço e do cartão (mensal × N, sem as limpezas únicas).
      : preco ? resumoEmMeses(p.totalPeriodo ?? preco.total, preco.meses) : null,
    linha: "Caução e taxas no detalhe",
    status: statusDisponibilidade(p.availableFrom, p.hoje ?? hojeEmBrasilia()),
  };
}
