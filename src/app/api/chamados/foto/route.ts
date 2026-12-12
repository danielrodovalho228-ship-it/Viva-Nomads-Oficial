import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { consumirLimite, DIA } from "@/lib/limites";
import { tipoDoAnexo } from "@/lib/messages/anexos";
import { BUCKET_FOTOS_CHAMADO, caminhoFotoChamado, erroDaFotoDoChamado, type TipoFotoChamado } from "@/lib/chamados-estadia/regras";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * E1470 F1: uma foto do chamado da estadia. Só quem abriu o chamado (o morador da ordem) envia, e só no chamado aberto
 * (não resolvido nem encerrado). O arquivo vai para o bucket PRIVADO pelo servidor (0406, sem política para o
 * navegador); o tipo real vem dos primeiros bytes; até 4 por chamado. O nome original não é guardado.
 */
export async function POST(request: Request) {
  const supabase = await createClient();
  const admin = createAdminClient();
  if (!supabase || !admin) return NextResponse.json({ error: "Indisponível no momento." }, { status: 503 });
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Não autenticado." }, { status: 401 });

  const form = await request.formData().catch(() => null);
  const ordemId = String(form?.get("ordemId") ?? "");
  const file = form?.get("file");
  if (!UUID_RE.test(ordemId)) return NextResponse.json({ error: "Pedido inválido." }, { status: 400 });
  if (!(file instanceof File)) return NextResponse.json({ error: "Foto ausente." }, { status: 400 });

  const { data: ordem } = await admin.from("service_orders").select("id, tenant_id, status").eq("id", ordemId).maybeSingle();
  const o = ordem as { id: string; tenant_id: string; status: string } | null;
  // Quem não abriu o chamado não descobre que ele existe.
  if (!o || o.tenant_id !== user.id) return NextResponse.json({ error: "Chamado não encontrado." }, { status: 404 });
  if (o.status === "resolvido" || o.status === "encerrado") return NextResponse.json({ error: "Este chamado já não recebe fotos." }, { status: 409 });

  const { count } = await admin.from("service_order_fotos").select("id", { count: "exact", head: true }).eq("service_order_id", o.id);
  const cedo = erroDaFotoDoChamado(file.size || 1, "image/jpeg", count ?? 0);
  if (cedo) return NextResponse.json({ error: cedo }, { status: 413 });
  if (!(await consumirLimite(`chamado-foto:${user.id}`, 40, DIA))) {
    return NextResponse.json({ error: "Muitas fotos hoje. Tente novamente amanhã." }, { status: 429 });
  }

  const bytes = new Uint8Array(await file.arrayBuffer());
  const tipo = tipoDoAnexo(bytes);
  const erro = erroDaFotoDoChamado(bytes.length, tipo, count ?? 0);
  if (erro || !tipo) return NextResponse.json({ error: erro ?? "Foto inválida." }, { status: 415 });

  const fotoId = crypto.randomUUID();
  const caminho = caminhoFotoChamado(o.id, fotoId, tipo as TipoFotoChamado);
  const { error: eUp } = await admin.storage.from(BUCKET_FOTOS_CHAMADO).upload(caminho, bytes, { contentType: tipo, upsert: false });
  if (eUp) return NextResponse.json({ error: "Não foi possível salvar a foto agora." }, { status: 500 });
  const { error: eReg } = await admin
    .from("service_order_fotos")
    .insert({ id: fotoId, service_order_id: o.id, caminho, mime: tipo, tamanho: bytes.length, enviada_por: user.id });
  if (eReg) {
    await admin.storage.from(BUCKET_FOTOS_CHAMADO).remove([caminho]);
    return NextResponse.json({ error: "Não foi possível registrar a foto agora." }, { status: 500 });
  }
  return NextResponse.json({ ok: true, fotoId });
}
