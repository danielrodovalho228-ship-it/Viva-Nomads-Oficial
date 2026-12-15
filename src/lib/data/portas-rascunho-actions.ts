"use server";

import { createClient } from "@/lib/supabase/server";
import { fatosDosImoveis } from "@/lib/anuncio/prontidao-servidor";
import { portasDoServidor, type PortasDoServidor } from "@/lib/anuncio/portas-do-servidor";

/**
 * Peça (b) do item da matrícula (Gerente, 15/12): o assistente de cadastro lê, ao chegar à Revisão, as portas que só o
 * servidor conhece (matrícula com a chave ligada, foto repetida, caução em atraso) — pela MESMA fonte da barreira do
 * Publicar (fatosDosImoveis), só para o imóvel do dono da sessão. null = não se sabe (sem sessão ou a leitura falhou):
 * a tela não trava por isso, e o servidor decide no clique.
 */
export async function portasDoMeuRascunho(id: string): Promise<PortasDoServidor | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const supabase = await createClient();
  if (!supabase) return null;
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;
  try {
    const fatos = (await fatosDosImoveis(supabase, user.id, [id])).get(id) ?? null;
    return fatos ? portasDoServidor(fatos) : null;
  } catch {
    return null;
  }
}
