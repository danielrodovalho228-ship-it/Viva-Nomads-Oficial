import { numeroPublicoContrato } from "@/lib/contrato-ref";
import type { Fase, Papel, VistoriaNaLista } from "@/lib/vistoria-guiada/contrato-f2";
import { imovelCurto } from "@/lib/vistoria-guiada/resposta";
import { falhar, falharPelaBase, responder, sessaoDoPiloto } from "@/lib/vistoria-guiada/servidor";

interface NaBase {
  id: string;
  momento: "entrada" | "saida";
  fase: Fase;
  papel: Papel;
  aAgir: boolean;
  contratoId: string;
  imovelTitulo: string | null;
  imovelArea: string | null;
  imovelCidade: string | null;
  atualizadaEm: string;
}

/** E1387 F2, §5.2: as vistorias guiadas da conta da sessão (as canceladas incluídas), a mais recente primeiro. */
export async function GET(request: Request) {
  const s = await sessaoDoPiloto();
  if (!("conta" in s)) return s;
  const momento = new URL(request.url).searchParams.get("momento");
  if (momento !== null && momento !== "entrada" && momento !== "saida") return falhar("pedido_invalido");
  const { data, error } = await s.supabase.rpc("vistoria_guiada_lista", { p_momento: momento });
  if (error) return falharPelaBase(error, "lista");
  const vistorias: VistoriaNaLista[] = ((data ?? []) as NaBase[]).map((v) => ({
    id: v.id,
    momento: v.momento,
    fase: v.fase,
    papel: v.papel,
    aAgir: v.aAgir,
    contrato: { codigo: numeroPublicoContrato(v.contratoId) },
    imovel: { curto: imovelCurto(v.imovelTitulo, v.imovelArea, v.imovelCidade) },
    atualizadaEm: v.atualizadaEm,
  }));
  return responder({ vistorias });
}
