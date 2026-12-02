import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { decidirContaQa, MSG_QA_SEM_ENCERRAR } from "./observador-regras";

/*
  A guarda de QA de TRÊS marcas (E1246 REABERTO, ORDEM-DUET 1471; alargada no E1275, ORDEM-DUET 1634): a conta de QA —
  qa_admin, qa_leitor, ou a conta que entrou pela porta de QA (qa_entradas) — é recusada sempre, com a frase dada. Lê
  as colunas reais do perfil a cada pedido. Falha fechada: sem conseguir ler, recusa. Quem não tem marca de QA nunca é
  afetado. Usam-na as decisões de dinheiro da Central (recusaQaNoDinheiro) e as três portas que encerram contratos
  (recusaQaNoEncerramento: a jornada de teste e a conclusão do pedido pela Central).
*/
export { MSG_QA_SEM_ENCERRAR };

const MSG_SEM_LEITURA = "Não foi possível conferir a permissão agora. Tente de novo.";

export async function recusaContaQa(userId: string | null | undefined, mensagem: string): Promise<string | null> {
  if (!userId) return MSG_SEM_LEITURA;
  const admin = createAdminClient();
  if (!admin) return MSG_SEM_LEITURA;
  try {
    const { data: perfil, error } = await admin.from("profiles").select("qa_admin, qa_leitor").eq("id", userId).maybeSingle();
    if (error) return MSG_SEM_LEITURA;
    const { data: entradas, error: eEntradas } = await admin.from("qa_entradas").select("id").eq("usuario_id", userId).limit(1);
    if (eEntradas) return MSG_SEM_LEITURA;
    const p = (perfil ?? {}) as { qa_admin?: boolean | null; qa_leitor?: boolean | null };
    return decidirContaQa({ qaAdmin: p.qa_admin === true, qaLeitor: p.qa_leitor === true, entrouPelaPortaQa: ((entradas ?? []) as unknown[]).length > 0 }, mensagem);
  } catch {
    return MSG_SEM_LEITURA;
  }
}

/** E1275: a conta de QA nunca encerra contratos — nem pela jornada de teste, nem pela Central. */
export async function recusaQaNoEncerramento(userId: string | null | undefined): Promise<string | null> {
  return recusaContaQa(userId, MSG_QA_SEM_ENCERRAR);
}
