/*
  O painel de fechamento (closing-flow) só existe depois do aceite: o 1.º pagamento que mostra usa os valores do ACEITE,
  não os do anúncio do dia (regra decidida no #4563: os valores fixam-se no aceite; achado da Pista 3 no #4593). Puro.
   - Sem proposta, o aluguel e a limpeza de preparo vêm da cópia do aceite (valores_do_aceite: o aluguel desde a 0390,
     a limpeza de preparo desde a 0395).
   - Cópia anterior à 0395 (limpeza null): a limpeza de preparo do anúncio do dia, como antes.
   - Sem cópia (candidatura aceite antes da 0390): tudo do anúncio do dia, como antes.
*/

/** O que o painel de fechamento lê da cópia do aceite. limpezaPreparo null = cópia anterior à 0395. */
export interface CopiaDoFecho {
  aluguelMensal: number;
  limpezaPreparo: number | null;
}

const r2 = (v: number) => Math.round(v * 100) / 100;
/** Reais de 0 a um milhão; o resto (lixo, negativo, ausente) = null. */
const reaisOuNull = (v: unknown): number | null => {
  if (v === null || v === undefined || v === "") return null;
  const n = Number(v);
  return Number.isFinite(n) && n >= 0 && n <= 1_000_000 ? r2(n) : null;
};

/** A linha da cópia lida para o painel. null = sem aluguel válido (não há cópia que valha). */
export function copiaDoFecho(l: { aluguel_mensal?: unknown; limpeza_preparo?: unknown }): CopiaDoFecho | null {
  const aluguel = reaisOuNull(l.aluguel_mensal);
  if (!aluguel || aluguel <= 0) return null;
  return { aluguelMensal: aluguel, limpezaPreparo: reaisOuNull(l.limpeza_preparo) };
}

/** O imóvel que o painel recebe: o aluguel e a limpeza de preparo do aceite; o que a cópia não tem, do anúncio do dia. */
export function imovelDoFecho<T extends { monthlyPrice: number; prepFee: number }>(imovel: T, copia: CopiaDoFecho | null): T {
  if (!copia) return imovel;
  return {
    ...imovel,
    monthlyPrice: copia.aluguelMensal > 0 ? copia.aluguelMensal : imovel.monthlyPrice,
    prepFee: copia.limpezaPreparo ?? imovel.prepFee,
  };
}
