/*
  E1471, fatia 4 (cura da mordida do #4676): a leitura crua do Preço justo das casas do dono, sem dependência de
  servidor (testável com um cliente falso). As colunas do imóvel e a conta do total da Viva vêm de quem chama
  (painel-dono.ts: COLUNAS_IMOVEL_PRECO e totalVivaDoImovel, as mesmas do selo). Falha de leitura rejeita; casa sem
  linha fica fora do mapa (= sem link); sem ids não se lê nada.
*/
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Conferencia } from "./antifraude.ts";
import type { EntradaSelo } from "./comparacao.ts";

export interface DepsEntradasPrecoJusto<I> {
  colunas: string;
  totalViva: (imovel: I) => number;
}

export async function lerEntradasPrecoJusto<I>(admin: SupabaseClient, ids: string[], deps: DepsEntradasPrecoJusto<I>): Promise<Map<string, EntradaSelo>> {
  const out = new Map<string, EntradaSelo>();
  if (!ids.length) return out;
  const { data, error } = await admin
    .from("preco_justo_airbnb")
    .select(`property_id, conferencia, total_30_noites, consultado_em, properties!inner(${deps.colunas})`)
    .in("property_id", ids);
  if (error) throw new Error("Não foi possível ler o Preço justo das casas.");
  for (const r of (data ?? []) as unknown as { property_id: string; conferencia: Conferencia; total_30_noites: number | string | null; consultado_em: string | null; properties: I }[]) {
    out.set(r.property_id, {
      totalViva: deps.totalViva(r.properties),
      total30: r.total_30_noites == null ? null : Number(r.total_30_noites),
      consultadoEm: r.consultado_em,
      conferencia: r.conferencia,
    });
  }
  return out;
}
