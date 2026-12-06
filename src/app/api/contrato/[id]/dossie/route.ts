import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { dossieDaCaucao } from "@/lib/caucao/dossie-servidor";
import { MSG_DOSSIE_FALHOU } from "@/lib/caucao/dossie";

export const dynamic = "force-dynamic";

/**
 * E1261 PR 3 — o dossiê da caução em PDF (ESPEC-E1261 v21, 10.5; lote 28). Só as duas partes, e só com a chave: quem não é
 * parte recebe 404 (F29). Versão nova só se a linha do tempo mudou; senão, a última, com o mesmo ficheiro (F30, F31). Cada
 * versão é um DOS no registo único de documentos, com o código de conferência no rodapé. Sem cache.
 */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const admin = createAdminClient();
  if (!supabase || !admin) return NextResponse.json({ error: MSG_DOSSIE_FALHOU }, { status: 503 });
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Entre na sua conta." }, { status: 401 });
  const r = await dossieDaCaucao(admin, { contratoId: id, uid: user.id });
  if (!r.ok) return r.motivo === "nao_encontrado" ? NextResponse.json({ error: "Contrato não encontrado." }, { status: 404 }) : NextResponse.json({ error: MSG_DOSSIE_FALHOU }, { status: 503 });
  return new NextResponse(Buffer.from(r.bytes), {
    headers: {
      "content-type": "application/pdf",
      "content-disposition": `attachment; filename="${r.nome}"`,
      "cache-control": "private, no-store",
    },
  });
}
