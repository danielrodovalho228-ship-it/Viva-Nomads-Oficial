import { lerCorpoVazio } from "@/lib/vistoria-guiada/pedidos";
import { falhar, falharPelaBase, gravacao } from "@/lib/vistoria-guiada/servidor";

/** E1387 F2, §5.12: o aceite da conta da sessão a uma versão do registro; aceitar de novo dá o mesmo 200. */
export async function POST(request: Request, { params }: { params: Promise<{ vistoriaId: string; versao: string }> }) {
  const { vistoriaId, versao } = await params;
  return gravacao(request, vistoriaId, "aceiteDoRegistro", lerCorpoVazio, async (s) => {
    if (!/^[1-9]\d{0,5}$/.test(versao)) return falhar("nao_encontrada");
    const { data, error } = await s.supabase.rpc("vistoria_guiada_aceitar", { p_vistoria: vistoriaId, p_versao: Number(versao) });
    return error ? falharPelaBase(error, "aceite") : { estado: 200, corpo: data };
  });
}
