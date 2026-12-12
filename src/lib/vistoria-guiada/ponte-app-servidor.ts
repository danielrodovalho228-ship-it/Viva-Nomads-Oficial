import "server-only";
import { createClient } from "@/lib/supabase/server";
import { contaDoPilotoDaVistoria } from "./ponte-app";

/**
 * Vistoria guiada — a chave do piloto no site, com a sessão conferida no servidor. Devolve o id da conta quando ela está
 * na lista VISTORIA_CONTAS_PILOTO (a mesma do perfil piloto do app); sem a variável, sem sessão ou fora da lista: null.
 * A lista nunca sai do servidor.
 */
export async function contaDoPilotoDaVistoriaNaSessao(): Promise<string | null> {
  const lista = process.env.VISTORIA_CONTAS_PILOTO;
  if (!lista?.trim()) return null;
  try {
    const supabase = await createClient();
    if (!supabase) return null;
    const { data } = await supabase.auth.getUser();
    return contaDoPilotoDaVistoria(lista, data.user?.id);
  } catch {
    return null;
  }
}
