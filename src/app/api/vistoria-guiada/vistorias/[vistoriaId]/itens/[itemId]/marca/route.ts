import { lerMarca } from "@/lib/vistoria-guiada/pedidos";
import { falhar, falharPelaBase, gravacao, lerJson } from "@/lib/vistoria-guiada/servidor";

/** E1387 F2, §5.7: a marca de um item (só a captura, só na fase captura). estado null desfaz. Vale a última. */
export async function PUT(request: Request, { params }: { params: Promise<{ vistoriaId: string; itemId: string }> }) {
  const { vistoriaId, itemId } = await params;
  return gravacao(request, vistoriaId, "marca", (t) => lerJson(t, lerMarca), async (s, v) => {
    if (!/^[A-Za-z0-9_-]{1,64}$/.test(itemId)) return falhar("nao_encontrada");
    const { data, error } = await s.supabase.rpc("vistoria_guiada_marca", {
      p_vistoria: vistoriaId, p_item: itemId, p_modo: v.modo, p_estado: v.estado, p_nota: v.nota, p_tocado: v.tocadoEm,
    });
    return error ? falharPelaBase(error, "marca") : { estado: 200, corpo: data };
  });
}
