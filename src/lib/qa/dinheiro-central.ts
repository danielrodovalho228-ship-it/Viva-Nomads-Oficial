import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { decidirQaNoDinheiro, MSG_QA_SEM_DINHEIRO } from "./observador-regras";

/*
  E1246 REABERTO (ORDEM-DUET 1471) — a guarda das decisões de DINHEIRO da Central (anularRegistroPelaCentral e
  decidirDevolucaoPelaCentral), logo depois do ehAdmin: a conta de QA — qa_admin, qa_leitor, ou a conta que entrou pela
  porta de QA (qa_entradas) — é recusada sempre, com a mensagem literal. Lê as colunas reais do perfil a cada pedido.
  Falha fechada: sem conseguir ler, recusa. Quem não tem marca de QA nunca é afetado.
*/
export { MSG_QA_SEM_DINHEIRO };

const MSG_SEM_LEITURA = "Não foi possível conferir a permissão agora. Tente de novo.";

export async function recusaQaNoDinheiro(userId: string | null | undefined): Promise<string | null> {
  if (!userId) return MSG_SEM_LEITURA;
  const admin = createAdminClient();
  if (!admin) return MSG_SEM_LEITURA;
  try {
    const { data: perfil, error } = await admin.from("profiles").select("qa_admin, qa_leitor").eq("id", userId).maybeSingle();
    if (error) return MSG_SEM_LEITURA;
    const { data: entradas, error: eEntradas } = await admin.from("qa_entradas").select("id").eq("usuario_id", userId).limit(1);
    if (eEntradas) return MSG_SEM_LEITURA;
    const p = (perfil ?? {}) as { qa_admin?: boolean | null; qa_leitor?: boolean | null };
    return decidirQaNoDinheiro({ qaAdmin: p.qa_admin === true, qaLeitor: p.qa_leitor === true, entrouPelaPortaQa: ((entradas ?? []) as unknown[]).length > 0 });
  } catch {
    return MSG_SEM_LEITURA;
  }
}
