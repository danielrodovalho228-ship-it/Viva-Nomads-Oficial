import { createAdminClient } from "@/lib/supabase/admin";
import { montarResposta, type LeituraDaBase } from "@/lib/vistoria-guiada/resposta";
import { assinarLeitura, falhar, falharPelaBase, porta, responder, sessaoDoPiloto } from "@/lib/vistoria-guiada/servidor";

/**
 * E1387 F2, §5.3: a vistoria, na forma do contrato. As mídias confirmadas chegam com URL assinada de leitura (5 min);
 * o caminho do arquivo e as coordenadas nunca saem. Sem armazenamento: indisponivel, nunca dados vazios.
 */
export async function GET(_request: Request, { params }: { params: Promise<{ vistoriaId: string }> }) {
  const { vistoriaId } = await params;
  const s = await sessaoDoPiloto();
  if (!("conta" in s)) return s;
  const p = await porta(s, vistoriaId, "vistoria");
  if (!("fase" in p)) return p;
  const { data, error } = await s.supabase.rpc("vistoria_guiada_ler", { p_vistoria: vistoriaId });
  if (error) return falharPelaBase(error, "vistoria");
  const leitura = data as LeituraDaBase;
  const admin = createAdminClient();
  if (!admin) return falhar("indisponivel");
  const assinadas = await assinarLeitura(admin, leitura.midias.map((m) => m.caminho));
  if (!assinadas) return falhar("indisponivel");
  return responder(montarResposta(leitura, assinadas));
}
