"use server";

import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { estadoIdentidade } from "@/lib/identidade/estado-servidor";
import type { SeloPergunta } from "@/lib/anuncio/pergunta-ao-dono";

/**
 * E1455 (E1454 fatia 5): o selo de confiança de QUEM PERGUNTA, para a prévia da tela "Fazer uma pergunta". Só sinais
 * confirmados (CAF pela fonte única, e-mail confirmado, telefone verificado); nenhum contacto sai daqui. Sem sessão →
 * null. Leitura que falha → o sinal fica falso (nunca afirmar o que não se conferiu).
 */
export async function meuSeloDaPergunta(): Promise<SeloPergunta | null> {
  const supabase = await createClient();
  if (!supabase) return null;
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;
  const admin = createAdminClient();
  if (!admin) return { identidadeCaf: false, emailConfirmado: !!user.email_confirmed_at, telefoneVerificado: false };
  const [identidade, fones] = await Promise.all([
    estadoIdentidade(admin, user.id).catch(() => null),
    admin.rpc("telefones_verificados", { p_ids: [user.id] }).then(
      (r) => r,
      () => ({ data: null, error: true }),
    ),
  ]);
  const telefoneVerificado = !fones.error && ((fones.data ?? []) as { verificado: boolean }[]).some((f) => f.verificado);
  return { identidadeCaf: identidade?.estado === "confirmada", emailConfirmado: !!user.email_confirmed_at, telefoneVerificado };
}
