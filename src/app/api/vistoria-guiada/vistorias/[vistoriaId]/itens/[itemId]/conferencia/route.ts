import { lerConferenciaDoItem } from "@/lib/vistoria-guiada/pedidos";
import { falhar, falharPelaBase, gravacao, lerJson } from "@/lib/vistoria-guiada/servidor";

/** E1387 F2, §5.10: aceitar, contestar (com nota) ou reabrir um item (só a conferência, só na fase conferencia). */
export async function PUT(request: Request, { params }: { params: Promise<{ vistoriaId: string; itemId: string }> }) {
  const { vistoriaId, itemId } = await params;
  return gravacao(request, vistoriaId, "conferenciaDoItem", (t) => lerJson(t, lerConferenciaDoItem), async (s, v) => {
    if (!/^[A-Za-z0-9_-]{1,64}$/.test(itemId)) return falhar("nao_encontrada");
    const { data, error } = await s.supabase.rpc("vistoria_guiada_conferir", {
      p_vistoria: vistoriaId, p_item: itemId, p_estado: v.estado, p_nota: v.nota, p_foto: v.fotoMidiaId, p_tocado: v.tocadoEm,
    });
    return error ? falharPelaBase(error, "conferência") : { estado: 200, corpo: data };
  });
}
