/*
  E1471, fatia 4: a leitura do Preço justo de cada casa do DONO, para a ferramenta Comparar casas. A mesma leitura do
  selo (selosDoMotor/avisosDoMotor: preco_justo_airbnb com o imóvel, o total da Viva pela mesma conta), devolvida crua
  para a tela dizer o estado, a validade e a idade da consulta (lib/ferramentas/comparar.ts). Recebe o cliente de
  serviço e só os ids dos imóveis do próprio dono. Casa sem linha = sem link (fora do mapa). A leitura em si está em
  entradas-preco-justo.ts (testada com um cliente falso); aqui só se lhe dão as colunas e a conta do selo.
*/
import type { SupabaseClient } from "@supabase/supabase-js";
import type { EntradaSelo } from "@/lib/comparador-airbnb/comparacao";
import { COLUNAS_IMOVEL_PRECO, totalVivaDoImovel } from "@/lib/comparador-airbnb/comparacao-servidor";
import { lerEntradasPrecoJusto } from "@/lib/comparador-airbnb/entradas-preco-justo";

export async function entradasPrecoJusto(admin: SupabaseClient, ids: string[]): Promise<Map<string, EntradaSelo>> {
  return lerEntradasPrecoJusto(admin, ids, { colunas: COLUNAS_IMOVEL_PRECO, totalViva: totalVivaDoImovel });
}
