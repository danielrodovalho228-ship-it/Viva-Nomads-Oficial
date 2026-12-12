/*
  E1415 — as tabelas de casos que correm DOS DOIS LADOS: no site (node --test) e no banco (a prova executada da 0388,
  tests/e2e/fixtures/prova-0388.ts). Se o site e o banco divergirem num caso, uma das duas provas falha. PURO.
*/
/** A duração (r5 do banco = cabeNoPrazo): X dias cabe se mínimo ≤ X ≤ máximo; sem mínimo 30, sem máximo 180. */
export const CASOS_PRAZO: readonly { nome: string; min: number | null; max: number | null; dias: number; cabe: boolean }[] = [
  { nome: "dentro", min: 30, max: 180, dias: 60, cabe: true },
  { nome: "no mínimo", min: 60, max: 180, dias: 60, cabe: true },
  { nome: "abaixo do mínimo", min: 90, max: 180, dias: 60, cabe: false },
  { nome: "no máximo", min: 30, max: 120, dias: 120, cabe: true },
  { nome: "acima do máximo (a folga de 30 dias de antes)", min: 30, max: 90, dias: 120, cabe: false },
  { nome: "sem mínimo nem máximo", min: null, max: null, dias: 180, cabe: true },
  { nome: "sem máximo, acima de 180", min: null, max: null, dias: 210, cabe: false },
  { nome: "sem mínimo, abaixo de 30", min: null, max: 180, dias: 20, cabe: false },
];

/** O total por mês do cartão (total_mes_do_cartao = totalMesDaLinha). */
export const CASOS_TOTAL: readonly { nome: string; linha: Record<string, unknown>; total: number }[] = [
  { nome: "só aluguel", linha: { monthly_price: 2000 }, total: 2000 },
  { nome: "aluguel + condomínio + contas fixas", linha: { monthly_price: 2000, condo_fee: 300, utilities_mode: "fixed", utilities_estimate: 150 }, total: 2450 },
  { nome: "contas medidas ficam fora", linha: { monthly_price: 2000, utilities_mode: "measured", utilities_estimate: 150 }, total: 2000 },
  { nome: "limpeza durante a estadia entra", linha: { monthly_price: 2000, limpeza_estadia: { porMes: 2, inclui: "", valorMes: 400 } }, total: 2400 },
  { nome: "limpeza incluída (valor 0)", linha: { monthly_price: 2000, limpeza_estadia: { porMes: 1, inclui: "", valorMes: 0 } }, total: 2000 },
  { nome: "pacote inválido (3 por mês) fica fora", linha: { monthly_price: 2000, limpeza_estadia: { porMes: 3, valorMes: 400 } }, total: 2000 },
  { nome: "pacote com 0 por mês fica fora", linha: { monthly_price: 2000, limpeza_estadia: { porMes: 0, valorMes: 400 } }, total: 2000 },
  { nome: "valor acima de 100.000 fica fora", linha: { monthly_price: 2000, limpeza_estadia: { porMes: 1, valorMes: 100001 } }, total: 2000 },
  { nome: "caução e limpezas avulsas ficam fora", linha: { monthly_price: 2000, deposit_amount: 4000, prep_fee: 300, checkout_cleaning_fee: 200, checkout_cleaning_enabled: true }, total: 2000 },
];
