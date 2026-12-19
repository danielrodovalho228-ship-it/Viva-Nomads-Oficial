import { lerNaoVistoriado } from "@/lib/vistoria-guiada/pedidos";
import { falhar, falharPelaBase, gravacao, lerJson } from "@/lib/vistoria-guiada/servidor";

/**
 * E1387 F2, f2-servidor.5 (§56 e §61): a marca do cômodo não vistoriado (só a captura, só na fase captura, só num
 * cômodo sem foto da captura confirmada). motivo null desfaz. O motivo chega aqui já pelos filtros das mensagens
 * (lerNaoVistoriado): contato mascarado, CPF e RG recusados. A função da base volta a conferir tudo.
 */
export async function PUT(request: Request, { params }: { params: Promise<{ vistoriaId: string; comodoId: string }> }) {
  const { vistoriaId, comodoId } = await params;
  return gravacao(request, vistoriaId, "naoVistoriado", (t) => lerJson(t, lerNaoVistoriado), async (s, v) => {
    if (!/^[A-Za-z0-9_-]{1,64}$/.test(comodoId)) return falhar("nao_encontrada");
    const { data, error } = await s.supabase.rpc("vistoria_guiada_nao_vistoriado", {
      p_vistoria: vistoriaId, p_comodo: comodoId, p_motivo: v.motivo,
    });
    return error ? falharPelaBase(error, "não vistoriado") : { estado: 200, corpo: data };
  });
}
