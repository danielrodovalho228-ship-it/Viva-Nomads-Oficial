import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { ancoraDaSessao, sessaoVencida } from "@/lib/auth/sessao-vencida";
import { claimsDoCookie, cookieDaSessao, cookiesDoVisitante } from "@/lib/auth/sessao-do-cookie";
import { fetchComUsuarioPorPedido } from "./usuario-por-pedido";

type CookieStore = Awaited<ReturnType<typeof cookies>>;

function clienteCom(url: string, key: string, cookieStore: CookieStore, getAll: () => { name: string; value: string }[]) {
  return createServerClient(url, key, {
    // §28: o getUser vai ao Auth uma vez por pedido (a chave é o cookieStore do pedido). Ver usuario-por-pedido.ts.
    global: { fetch: fetchComUsuarioPorPedido((...a) => fetch(...a), cookieStore) },
    cookies: {
      getAll,
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) =>
            cookieStore.set(name, value, options)
          );
        } catch {
          // Chamado a partir de um Server Component — pode ser ignorado
          // quando há middleware atualizando a sessão.
        }
      },
    },
  });
}

/**
 * Cliente Supabase para Server Components / Route Handlers / ações do servidor — o cliente ÚNICO do servidor.
 * Retorna `null` quando as variáveis de ambiente ainda não foram configuradas.
 *
 * E1320: uma sessão com 24 horas ou mais desde a entrada é tratada como inexistente. A âncora é o primeiro fator do amr
 * do token da própria sessão (lido do cookie, sem rede); só sem amr se vai ao Auth buscar a reserva (last_sign_in_at).
 * Vencida → tenta tirar os cookies da sessão (numa ação ou rota a remoção vai na resposta; num Server Component o
 * proxy já o fez) e devolve um cliente de VISITANTE: sem usuário, e as consultas seguem com a chave anónima.
 */
export async function createClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return null;

  const cookieStore = await cookies();
  const cliente = clienteCom(url, key, cookieStore, () => cookieStore.getAll());

  const claims = claimsDoCookie(cookieStore.getAll());
  if (!claims) return cliente; // sem sessão (ou ilegível: o próprio Auth recusa)
  let usuario: { last_sign_in_at?: string | null } | null = null;
  if (ancoraDaSessao(claims, null).fonte !== "amr") {
    const { data } = await cliente.auth.getUser();
    if (!data.user) return cliente; // o Auth já não reconhece a sessão: nada a decidir aqui
    usuario = data.user;
    console.warn("[E1320] token sem amr com hora: a âncora da sessão é a reserva (last_sign_in_at)");
  }
  if (!sessaoVencida(claims, usuario, Date.now())) return cliente;

  for (const c of cookieStore.getAll()) {
    if (!cookieDaSessao(c.name)) continue;
    try {
      cookieStore.delete(c.name);
    } catch {
      // Server Component: não pode escrever cookies; o cliente abaixo ignora-os na mesma.
    }
  }
  return clienteCom(url, key, cookieStore, () => cookiesDoVisitante(cookieStore.getAll()));
}
