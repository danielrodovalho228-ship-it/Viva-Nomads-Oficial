/*
  Adequação silenciosa (cura): as leituras do servidor que a regra única (visibilidade-publica.ts) precisa fora da lista
  pública — a correspondência de pedidos e os alertas de buscas guardadas. Sem "use server": só é chamado do servidor.
  Uma leitura que falha não esconde nada (o mesmo que a lista pública faz quando o nível não se lê: attachNivel).
*/
import type { SupabaseClient } from "@supabase/supabase-js";
import type { NivelOuAdequacao } from "@/config/niveis";
import { motivoForaDaBusca } from "@/lib/anuncio/visibilidade-publica";

/** O nível gravado de cada imóvel (imovel_nivel). */
export async function niveisPublicos(db: SupabaseClient, ids: readonly string[]): Promise<Map<string, NivelOuAdequacao>> {
  const m = new Map<string, NivelOuAdequacao>();
  if (!ids.length) return m;
  const { data, error } = await db.from("imovel_nivel").select("property_id, nivel").in("property_id", [...new Set(ids)]);
  if (error) {
    console.error("[visibilidade] nível ilegível:", error.message);
    return m;
  }
  for (const r of (data ?? []) as { property_id: string; nivel: NivelOuAdequacao }[]) m.set(r.property_id, r.nivel);
  return m;
}

/** Os imóveis (ativos) que a regra única tira do público por adequação. */
export async function imoveisForaDaBusca(db: SupabaseClient, ids: readonly string[]): Promise<Set<string>> {
  const niveis = await niveisPublicos(db, ids);
  return new Set(ids.filter((id) => motivoForaDaBusca({ status: "active", nivel: niveis.get(id) ?? null })));
}
