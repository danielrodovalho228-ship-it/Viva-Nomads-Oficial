/*
  Segurança F2a — as ligações do servidor da confirmação extra (sem "use server": as ações importam daqui).
  O cliente do código não tem cookies nem sessão guardada: conferir o código não troca a sessão de ninguém.
*/
import { createClient as clienteSemCookies } from "@supabase/supabase-js";
import { confirmarCodigoDaPessoa } from "./confirmacao-dinheiro.ts";

export function clienteDoCodigoDinheiro() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const chave = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !chave) return null;
  return clienteSemCookies(url, chave, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } });
}

type ComUsuario = { auth: { getUser(): Promise<{ data: { user: { id?: string; email?: string | null } | null } }> } } | null;

export async function quemSouEuParaDinheiro(supabase: ComUsuario): Promise<{ id: string; email: string } | null> {
  if (!supabase) return null;
  const { data } = await supabase.auth.getUser();
  const u = data.user;
  return u?.id && u.email ? { id: u.id, email: u.email.toLowerCase() } : null;
}

/** O código da confirmação extra, conferido pelo Auth para esta pessoa. */
export function codigoConfere(eu: { id: string; email: string }, codigo: string): Promise<boolean> {
  return confirmarCodigoDaPessoa(clienteDoCodigoDinheiro, eu, codigo);
}
