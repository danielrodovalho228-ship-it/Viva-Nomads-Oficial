import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { BUCKET_FOTOS_CHAMADO } from "@/lib/chamados-estadia/regras";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * E1470 F1: abre uma foto do chamado da estadia. Só as duas partes da ordem (o morador e o proprietário); a resposta é
 * um redirecionamento para URL assinada de 10 minutos. Nada público, nada em cache compartilhado.
 */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!UUID_RE.test(id)) return NextResponse.json({ error: "Foto não encontrada." }, { status: 404 });
  const supabase = await createClient();
  const admin = createAdminClient();
  if (!supabase || !admin) return NextResponse.json({ error: "Indisponível no momento." }, { status: 503 });
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Não autenticado." }, { status: 401 });

  const { data, error } = await admin.from("service_order_fotos").select("caminho, service_orders(tenant_id, owner_id)").eq("id", id).maybeSingle();
  if (error) return NextResponse.json({ error: "Não foi possível abrir a foto agora." }, { status: 500 });
  const f = data as { caminho: string; service_orders: { tenant_id: string; owner_id: string } | null } | null;
  const parte = f?.service_orders && (f.service_orders.tenant_id === user.id || f.service_orders.owner_id === user.id);
  if (!f || !parte) return NextResponse.json({ error: "Foto não encontrada." }, { status: 404 });

  const { data: assinada, error: eUrl } = await admin.storage.from(BUCKET_FOTOS_CHAMADO).createSignedUrl(f.caminho, 600);
  if (eUrl || !assinada?.signedUrl) return NextResponse.json({ error: "Não foi possível abrir a foto agora." }, { status: 500 });
  const res = NextResponse.redirect(assinada.signedUrl, 302);
  res.headers.set("Cache-Control", "private, no-store");
  return res;
}
