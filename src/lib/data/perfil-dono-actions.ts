"use server";

import { createClient } from "@/lib/supabase/server";
import { perfilDonoCompleto } from "@/lib/anuncio/perfil-dono";

/**
 * Revisão × porta do perfil (Gerente, 13/12): o assistente lê, ao abrir, se o perfil de proprietário está completo — a
 * MESMA regra que o servidor aplica ao publicar (F45, perfilDonoCompleto). Assim a revisão não diz "Tudo pronto" com o
 * publicar a recusar. null = não se sabe (sem sessão ou a leitura falhou): a tela não trava por isso, e o servidor decide.
 */
export async function meuPerfilDonoCompleto(): Promise<boolean | null> {
  const supabase = await createClient();
  if (!supabase) return null;
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;
  const { data, error } = await supabase.from("profiles").select("full_name, phone").eq("id", user.id).maybeSingle();
  if (error) return null;
  return perfilDonoCompleto(data as { full_name: string | null; phone: string | null } | null);
}
