import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { ehAdmin } from "@/lib/data/admin-guard";
import { ehObservadorQa } from "@/lib/qa/observador";
import { numeroPublicoContrato } from "@/lib/contrato-ref";
import { hojeBR } from "@/lib/utils";
import { lerCaso, registarNoRasto, resolverContrato } from "@/lib/central/rasto-servidor";
import { avisoDeCorte, csvDoCaso, eventosDoCaso, lerBuscaDoCaso, nomeDoFicheiroDoCaso } from "@/lib/central/rasto-central";

export const dynamic = "force-dynamic";

/**
 * Central, fatia 4e — exportar o caso: a linha do tempo inteira num CSV. Só admin com AAL2 (ehAdmin); o observador e quem
 * não é admin recebem 404, sem saber se o contrato existe. A exportação fica no registo ANTES de o ficheiro sair; se o
 * registo falhar, nada sai (503). Nada fica em cache.
 */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id: bruto } = await params;
  const supabase = await createClient();
  const admin = createAdminClient();
  if (!supabase || !admin) return NextResponse.json({ error: "Indisponível." }, { status: 503 });
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user || !(await ehAdmin(supabase, user.id)) || (await ehObservadorQa(user.id))) return NextResponse.json({ error: "Não encontrado." }, { status: 404 });
  const busca = lerBuscaDoCaso(bruto);
  if (!busca || !("id" in busca)) return NextResponse.json({ error: "Não encontrado." }, { status: 404 });
  try {
    const id = await resolverContrato(admin, busca);
    if (!id) return NextResponse.json({ error: "Não encontrado." }, { status: 404 });
    const ref = numeroPublicoContrato(id);
    await registarNoRasto(admin, user.id, "caso_exportado", id, ref);
    const caso = await lerCaso(admin, id);
    if (!caso) return NextResponse.json({ error: "Não encontrado." }, { status: 404 });
    const { data: perfil } = await admin.from("profiles").select("full_name").eq("id", user.id).maybeSingle();
    const agora = new Date().toISOString();
    const csv = csvDoCaso(ref, eventosDoCaso(caso), agora, (perfil as { full_name?: string | null } | null)?.full_name?.trim() || "Equipe Viva Nomads", avisoDeCorte(caso.cortes));
    return new NextResponse(csv, {
      headers: {
        "content-type": "text/csv; charset=utf-8",
        "content-disposition": `attachment; filename="${nomeDoFicheiroDoCaso(ref, hojeBR())}"`,
        "cache-control": "private, no-store",
      },
    });
  } catch {
    return NextResponse.json({ error: "Não foi possível exportar o caso agora." }, { status: 503 });
  }
}
