import { lerCorpoVazio } from "@/lib/vistoria-guiada/pedidos";
import { falharPelaBase, gravacao } from "@/lib/vistoria-guiada/servidor";

/** E1387 F2, §5.9: a captura completa passa à conferência; senão incompleta, com o que falta. */
export async function POST(request: Request, { params }: { params: Promise<{ vistoriaId: string }> }) {
  const { vistoriaId } = await params;
  return gravacao(request, vistoriaId, "enviarCaptura", lerCorpoVazio, async (s) => {
    const { data, error } = await s.supabase.rpc("vistoria_guiada_enviar_captura", { p_vistoria: vistoriaId });
    return error ? falharPelaBase(error, "enviar captura") : { estado: 200, corpo: data };
  });
}
