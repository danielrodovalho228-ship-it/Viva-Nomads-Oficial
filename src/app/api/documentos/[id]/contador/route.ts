import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { linkDoAnexoContador } from "@/lib/fiscal/anexo-contador-servidor";

/**
 * E1460 fatia 3 — abre o documento do contador anexado a um recibo de aluguel. Só as partes do contrato (a leitura do
 * recibo passa pelo RLS da pessoa e confere que ela é o proprietário ou o morador); o arquivo sai do bucket PRIVADO
 * por ligação assinada curta.
 */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return NextResponse.json({ error: "Documento inválido." }, { status: 400 });
  const supabase = await createClient();
  const admin = createAdminClient();
  if (!supabase || !admin) return NextResponse.json({ error: "Indisponível." }, { status: 503 });
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Entre na sua conta." }, { status: 401 });
  const url = await linkDoAnexoContador({ sessao: supabase as never, admin, userId: user.id }, id);
  if (!url) return NextResponse.json({ error: "Documento não encontrado." }, { status: 404 });
  return NextResponse.redirect(url, 302);
}
