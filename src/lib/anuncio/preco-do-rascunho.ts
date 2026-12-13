/*
  Jornadas do Zeus (Z3, ordem do Gerente de 13/12/2026) — o total por mês de um RASCUNHO, uma só fonte. PURO.
  O assistente guarda o que o dono preenche no draft_data; as colunas do anúncio (monthly_price, condo_fee,
  utilities_*) só se gravam ao publicar. A revisão (o assistente) mostrava o total do draft_data e Meus anúncios o das
  colunas por gravar: o mesmo anúncio com R$ 3.420 e R$ 3.200. Aqui fica a leitura do preço de um rascunho, como o
  assistente o restaura ao abrir (novo/page.tsx: o preço e o consumo só sugeridos voltam vazios, o modo do consumo pela
  resposta — respostasAoAbrirRascunho), para Meus anúncios mostrar o mesmo total que a revisão.
*/
import type { CamposTotalMes } from "../precos.ts";
import { respostasAoAbrirRascunho } from "./nada-nasce-decidido.ts";

export interface CamposDePrecoDoRascunho {
  monthlyPrice: number;
  condoFee: number;
  utilitiesMode: "fixed" | "real";
  utilitiesEstimate: number;
}

const numero = (v: unknown): number => {
  const n = typeof v === "number" ? v : typeof v === "string" ? Number(v.replace(",", ".")) : NaN;
  return Number.isFinite(n) && n > 0 ? n : 0;
};

/** Os campos do total por mês de um rascunho (draft_data), lidos como o assistente os restaura. */
export function camposDePrecoDoRascunho(d: Record<string, unknown>): CamposDePrecoDoRascunho & CamposTotalMes {
  const r = respostasAoAbrirRascunho(d);
  return {
    monthlyPrice: r.limparPreco ? 0 : numero(d.monthlyPrice),
    condoFee: numero(d.condoFee),
    // A prévia do assistente conta o consumo como fixo enquanto o modo não foi escolhido (E1322).
    utilitiesMode: r.modoConsumo ?? "fixed",
    utilitiesEstimate: r.limparConsumo ? 0 : numero(d.utilitiesEstimate),
  };
}
