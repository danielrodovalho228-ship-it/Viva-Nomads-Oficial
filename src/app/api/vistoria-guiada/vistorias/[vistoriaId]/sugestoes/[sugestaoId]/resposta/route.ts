import { lerRespostaDaSugestao } from "@/lib/vistoria-guiada/pedidos";
import { ehUuid, falhar, falharPelaBase, gravacao, lerJson } from "@/lib/vistoria-guiada/servidor";

/** E1387 F2, §5.8: a resposta da captura a uma sugestão da leitura automática (antes da F3, nenhuma existe: 404). */
export async function PUT(request: Request, { params }: { params: Promise<{ vistoriaId: string; sugestaoId: string }> }) {
  const { vistoriaId, sugestaoId } = await params;
  return gravacao(request, vistoriaId, "respostaDaSugestao", (t) => lerJson(t, lerRespostaDaSugestao), async (s, v) => {
    if (!ehUuid(sugestaoId)) return falhar("nao_encontrada");
    const { data, error } = await s.supabase.rpc("vistoria_guiada_sugestao", {
      p_vistoria: vistoriaId, p_sugestao: sugestaoId, p_resposta: v.resposta, p_correcao: v.correcao, p_tocado: v.tocadoEm,
    });
    return error ? falharPelaBase(error, "sugestão") : { estado: 200, corpo: data };
  });
}
