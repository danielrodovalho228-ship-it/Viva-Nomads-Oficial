import { lerRespostaDoComodo } from "@/lib/vistoria-guiada/pedidos";
import { falhar, falharPelaBase, gravacao, lerJson } from "@/lib/vistoria-guiada/servidor";

/**
 * E1387 F2, f2-servidor.6 (§63): a resposta da conferência a um cômodo marcado não vistoriado (só a conferência, só
 * na fase conferência). aceito deixa os itens «Não verificado»; contestado exige o motivo, que chega já pelos filtros
 * das mensagens (lerRespostaDoComodo), e abre, no envio da conferência, uma divergência pendente do cômodo.
 */
export async function PUT(request: Request, { params }: { params: Promise<{ vistoriaId: string; comodoId: string }> }) {
  const { vistoriaId, comodoId } = await params;
  return gravacao(request, vistoriaId, "respostaDoComodo", (t) => lerJson(t, lerRespostaDoComodo), async (s, v) => {
    if (!/^[A-Za-z0-9_-]{1,64}$/.test(comodoId)) return falhar("nao_encontrada");
    const { data, error } = await s.supabase.rpc("vistoria_guiada_responder_comodo", {
      p_vistoria: vistoriaId, p_comodo: comodoId, p_estado: v.resposta, p_motivo: v.motivo, p_tocado: v.tocadoEm,
    });
    return error ? falharPelaBase(error, "resposta do cômodo") : { estado: 200, corpo: data };
  });
}
