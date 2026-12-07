import { dentroDoLimitePorIp, ipDoPedido, sondar } from "@/lib/saude/sonda";

/**
 * ORDEM-DUET-2052 — a sonda de saúde. Pública, com limite por IP; não grava nada. 200 { ok: true } quando as duas
 * leituras (chave de serviço e chave pública) passam; 503 { ok: false } quando alguma falha — sem dizer qual. O
 * chamador do GitHub (.github/workflows/sonda-saude.yml) e o monitor externo apontam para aqui.
 */
const SEM_CACHE = { "cache-control": "no-store, max-age=0" };

export async function GET(request: Request) {
  if (!dentroDoLimitePorIp(ipDoPedido(request))) {
    return Response.json({ ok: false }, { status: 429, headers: { ...SEM_CACHE, "retry-after": "60" } });
  }
  const r = await sondar();
  return Response.json({ ok: r.ok }, { status: r.ok ? 200 : 503, headers: SEM_CACHE });
}
