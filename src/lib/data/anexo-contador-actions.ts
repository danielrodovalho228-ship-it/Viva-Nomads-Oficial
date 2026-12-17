"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { anexarDocumentoDoContador } from "@/lib/fiscal/anexo-contador-servidor";
import { codigoDoErroAnexo } from "@/lib/fiscal/anexo-contador";

/** E1460 fatia 3: o proprietário CNPJ anexa (opcional) o documento do contador a um recibo de aluguel dele. */
export async function anexarDocumentoDoContadorAction(formData: FormData): Promise<void> {
  const supabase = await createClient();
  const admin = createAdminClient();
  if (!supabase || !admin) return;
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return;
  const documentoId = String(formData.get("documento") ?? "");
  const file = formData.get("arquivo");
  if (!(file instanceof File)) return;
  const r = await anexarDocumentoDoContador({ sessao: supabase as never, admin, userId: user.id }, documentoId, { tipo: file.type, tamanho: file.size, bytes: new Uint8Array(await file.arrayBuffer()) });
  revalidatePath("/dashboard/recibos");
  if (!r.ok) {
    console.error("[anexo-contador] recusado", { motivo: r.erro });
    // #4622: a recusa aparece junto do recibo; a URL leva só um código fixo, o mês e o id do recibo.
    const mes = String(formData.get("mes") ?? "");
    redirect(`/dashboard/recibos?${new URLSearchParams({ ...(/^\d{4}-\d{2}$/.test(mes) ? { mes } : {}), doc: documentoId, anexo_erro: codigoDoErroAnexo(r.erro) })}`);
  }
}
