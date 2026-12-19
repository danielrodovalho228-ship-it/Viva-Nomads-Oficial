import { falhar, falharPelaBase, responder, sessaoDoPiloto } from "@/lib/vistoria-guiada/servidor";

/**
 * E1387 F2, §5.4 e regra 2: o ponto do imóvel (o endereço exato), só para as partes do contrato assinado pelas duas e
 * para o avaliador designado desta vistoria, nas fases captura, conferencia e divergencia (a porta é a função da base,
 * vistoria_guiada_ponto, que confere tudo isto). no-store; a coordenada nunca vai para registos.
 */
export async function GET(_request: Request, { params }: { params: Promise<{ vistoriaId: string }> }) {
  const { vistoriaId } = await params;
  const s = await sessaoDoPiloto();
  if (!("conta" in s)) return s;
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(vistoriaId)) return falhar("nao_encontrada");
  const { data, error } = await s.supabase.rpc("vistoria_guiada_ponto", { p_vistoria: vistoriaId });
  if (error) return falharPelaBase(error, "ponto");
  const ponto = (data as { ponto?: { lat?: unknown; lng?: unknown } } | null)?.ponto;
  if (typeof ponto?.lat !== "number" || typeof ponto?.lng !== "number") return falhar("indisponivel");
  return responder({ ponto: { lat: ponto.lat, lng: ponto.lng } });
}
