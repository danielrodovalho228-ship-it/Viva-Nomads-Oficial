import { NextResponse } from "next/server";
import { listMyProperties } from "@/lib/data/properties";
import { apagadaEmDoLeitor } from "@/lib/data/conta-apagada";
import { anunciosDaConta } from "@/lib/simulador-meu-anuncio";

/**
 * Imóveis do proprietário logado (todos os status), para telas client —
 * visão geral e orçamentos. Em modo demonstração, devolve exemplos.
 * E1360: com `?exigir=1` (o clique "Usar dados do meu imóvel" do Simulador), a falha da leitura responde 500 com o erro,
 * em vez de virar lista vazia. Conta apagada (E1349) não leva anúncio nenhum para o simulador. Sem o parâmetro, segue como antes.
 */
export async function GET(request: Request) {
  if (new URL(request.url).searchParams.get("exigir") === "1") {
    try {
      const properties = await listMyProperties({ exigir: true });
      const apagadaEm = await apagadaEmDoLeitor();
      return NextResponse.json({ properties: anunciosDaConta(properties, apagadaEm) });
    } catch (err) {
      return NextResponse.json({ erro: err instanceof Error ? err.message : "Falha ao ler os imóveis." }, { status: 500 });
    }
  }
  const properties = await listMyProperties();
  return NextResponse.json({ properties });
}
