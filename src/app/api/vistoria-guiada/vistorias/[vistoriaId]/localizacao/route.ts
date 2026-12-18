import { lerLocalizacao } from "@/lib/vistoria-guiada/pedidos";
import { falharPelaBase, gravacao, lerJson } from "@/lib/vistoria-guiada/servidor";

/** E1387 F2, §5.5: dentro ou fora do raio, medido no aparelho. Qualquer coordenada no corpo: cerca. */
export async function POST(request: Request, { params }: { params: Promise<{ vistoriaId: string }> }) {
  const { vistoriaId } = await params;
  return gravacao(request, vistoriaId, "localizacao", (t) => lerJson(t, lerLocalizacao), async (s, v) => {
    const { data, error } = await s.supabase.rpc("vistoria_guiada_localizacao", {
      p_vistoria: vistoriaId, p_dentro: v.dentroDoRaio, p_precisao: v.precisaoM, p_medida: v.medidaEm,
    });
    return error ? falharPelaBase(error, "localização") : { estado: 200, corpo: data };
  });
}
