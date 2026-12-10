import { NextResponse } from "next/server";
import { leitorHttp, lerIndices, memoriaDoProcesso } from "@/lib/indices/bcb";

/**
 * GET /api/indices — E1362: CDI, IPCA e IGP-M da API pública do Banco Central (SGS), cada um com a data da série e a fonte.
 * Público e sem dado de conta. Nunca falha: se o Banco Central não responder, devolve o último valor conhecido (marcado)
 * ou deixa o índice em `faltando`, e o simulador segue com o campo à mão. Trava: src/lib/indices/e1362-indices-bcb.test.ts.
 */
export async function GET() {
  const corpo = await lerIndices(leitorHttp, memoriaDoProcesso);
  return NextResponse.json(corpo, { headers: { "Cache-Control": "public, max-age=3600" } });
}
