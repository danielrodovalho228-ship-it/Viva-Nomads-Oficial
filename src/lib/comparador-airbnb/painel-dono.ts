/*
  E1471, fatia 4: a leitura do Preço justo de cada casa do DONO, para a ferramenta Comparar casas. A mesma leitura do
  selo (selosDoMotor/avisosDoMotor: preco_justo_airbnb com o imóvel, o total da Viva pela mesma conta), devolvida crua
  para a tela dizer o estado, a validade e a idade da consulta (lib/ferramentas/comparar.ts). Recebe o cliente de
  serviço e só os ids dos imóveis do próprio dono. Casa sem linha = sem link (null).
*/
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Conferencia } from "@/lib/comparador-airbnb/antifraude";
import type { EntradaSelo } from "@/lib/comparador-airbnb/comparacao";
import { COLUNAS_IMOVEL_PRECO, totalVivaDoImovel, type ImovelParaPreco } from "@/lib/comparador-airbnb/comparacao-servidor";

export async function entradasPrecoJusto(admin: SupabaseClient, ids: string[]): Promise<Map<string, EntradaSelo>> {
  const out = new Map<string, EntradaSelo>();
  if (!ids.length) return out;
  const { data, error } = await admin
    .from("preco_justo_airbnb")
    .select(`property_id, conferencia, total_30_noites, consultado_em, properties!inner(${COLUNAS_IMOVEL_PRECO})`)
    .in("property_id", ids);
  if (error) throw new Error("Não foi possível ler o Preço justo das casas.");
  for (const r of (data ?? []) as unknown as { property_id: string; conferencia: Conferencia; total_30_noites: number | null; consultado_em: string | null; properties: ImovelParaPreco }[]) {
    out.set(r.property_id, {
      totalViva: totalVivaDoImovel(r.properties),
      total30: r.total_30_noites == null ? null : Number(r.total_30_noites),
      consultadoEm: r.consultado_em,
      conferencia: r.conferencia,
    });
  }
  return out;
}
