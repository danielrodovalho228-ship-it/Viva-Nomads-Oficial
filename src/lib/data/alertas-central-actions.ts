"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { ehAdmin } from "@/lib/data/admin-guard";
import { recusaObservador } from "@/lib/qa/observador";
import { fraseDoErroDoAlerta, validarResolucao } from "@/lib/central/alertas-central";

export type ResultadoAlerta = { ok: true } | { ok: false; erro: string };

/**
 * Central, fatia 4a: fechar um alerta da Saúde e alertas, sempre com a resolução escrita (cerca 4). O banco (0403) trava
 * o alerta aberto, escreve "alerta_fechado" no registo de acções com a resolução e só depois fecha — na mesma transação.
 * O observador da QA vê os alertas, não fecha.
 */
export async function fecharAlertaCentral(alertaId: number, resolucao: string): Promise<ResultadoAlerta> {
  const supabase = await createClient();
  const admin = createAdminClient();
  if (!supabase || !admin || !Number.isSafeInteger(alertaId) || alertaId <= 0) return { ok: false, erro: "Sem permissão." };
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user || !(await ehAdmin(supabase, user.id))) return { ok: false, erro: "Sem permissão." };
  const recusa = await recusaObservador(user.id);
  if (recusa) return { ok: false, erro: recusa };
  const v = validarResolucao(resolucao);
  if (!v.ok) return { ok: false, erro: v.erro };
  const { error } = await admin.rpc("fechar_alerta_central", { p_autor: user.id, p_alerta: alertaId, p_resolucao: v.resolucao });
  if (error) {
    console.error("[fecharAlertaCentral]", error.code, error.message);
    return { ok: false, erro: fraseDoErroDoAlerta(error) };
  }
  revalidatePath("/admin");
  revalidatePath("/admin/sistema");
  return { ok: true };
}
