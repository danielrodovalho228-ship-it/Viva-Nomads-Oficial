import "server-only";
import type { createAdminClient } from "@/lib/supabase/admin";
import { caminhoDaGaleria } from "./deteccao";
import { COERENCIA_MAX_FOTOS, recusaCoerencia, type CoerenciaGravada } from "./coerencia";
import { COERENCIA_MIN_FOTOS, impressaoDoConjunto } from "./coerencia-fluxo";

/*
  E1436 — as leituras da coerência no servidor: o veredito gravado de um conjunto e a trava de publicar, que julga o
  conjunto GRAVADO do anúncio (property_photos, já sincronizado com o pedido antes da trava) pela mesma impressão da
  conferência. Leitura que falha (ou a 0391 ainda por aplicar): sem veredito → não trava (nunca sem explicação).
*/
type Admin = NonNullable<ReturnType<typeof createAdminClient>>;

export async function lerCoerenciaGravada(admin: Admin, propertyId: string, impressao: string): Promise<CoerenciaGravada | null> {
  const { data, error } = await admin
    .from("fotos_coerencia")
    .select("misturado, suspeitas, confirmado_em")
    .eq("property_id", propertyId)
    .eq("impressao", impressao)
    .maybeSingle();
  if (error || !data) return null;
  const d = data as { misturado: boolean; suspeitas: number[] | null; confirmado_em: string | null };
  return { veredito: { misturado: d.misturado, suspeitas: d.suspeitas ?? [] }, confirmadoEm: d.confirmado_em };
}

/**
 * A recusa para um conjunto de endereços de fotos (a explicação) ou null. Julga pela mesma impressão da conferência:
 * os caminhos da galeria do dono, pela ordem, até COERENCIA_MAX_FOTOS.
 * #4572 (mordida da Pista 3): serve para julgar as fotos PEDIDAS antes de qualquer uma ser gravada — num anúncio
 * ativo, property_photos é público, e a recusa tem de chegar antes de as fotos ficarem visíveis.
 */
export async function recusaDeCoerenciaDasFotos(admin: Admin | null, propertyId: string, ownerId: string, urls: readonly string[]): Promise<string | null> {
  if (!admin) return null;
  const caminhos = urls.map((u) => caminhoDaGaleria(u, ownerId)).filter((x): x is string => !!x);
  if (caminhos.length < COERENCIA_MIN_FOTOS) return null;
  return recusaCoerencia(await lerCoerenciaGravada(admin, propertyId, impressaoDoConjunto(caminhos.slice(0, COERENCIA_MAX_FOTOS))));
}

/** A recusa de publicar (com a explicação) ou null, pelas fotos GRAVADAS do anúncio (property_photos). */
export async function recusaDeCoerenciaDoAnuncio(admin: Admin | null, propertyId: string, ownerId: string): Promise<string | null> {
  if (!admin) return null;
  const { data, error } = await admin.from("property_photos").select("url").eq("property_id", propertyId).order("sort_order");
  if (error) return null;
  return recusaDeCoerenciaDasFotos(admin, propertyId, ownerId, ((data ?? []) as { url: string }[]).map((f) => f.url));
}
