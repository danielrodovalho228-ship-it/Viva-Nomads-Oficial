import { lerCorpoVazio } from "@/lib/vistoria-guiada/pedidos";
import { falharPelaBase, gravacao } from "@/lib/vistoria-guiada/servidor";

/** E1387 F2, §5.11: a conferência sem itens em aberto passa a divergência ou, sem contestações, ao registro v1. */
export async function POST(request: Request, { params }: { params: Promise<{ vistoriaId: string }> }) {
  const { vistoriaId } = await params;
  return gravacao(request, vistoriaId, "enviarConferencia", lerCorpoVazio, async (s) => {
    const { data, error } = await s.supabase.rpc("vistoria_guiada_enviar_conferencia", { p_vistoria: vistoriaId });
    return error ? falharPelaBase(error, "enviar conferência") : { estado: 200, corpo: data };
  });
}
