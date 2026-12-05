/*
  E1320 — o token da sessão lido do cookie gravado pelo @supabase/ssr, SEM rede e sem conferir a assinatura. Serve só
  para decidir se a sessão VENCEU (a âncora é o amr do próprio token): um token forjado com amr antigo só se tira a si
  próprio; um forjado com amr novo não ganha nada, porque o getUser e a RLS continuam a conferir a assinatura. PURO.
  Formato: cookie `sb-<ref>-auth-token` (ou pedaços `.0`, `.1`, … quando grande), valor "base64-" + base64url(JSON da
  sessão) ou o JSON cru; o JSON traz o access_token (JWT).
*/
export type CookieSimples = { name: string; value: string };

const NOME_SESSAO = /^(sb-.+-auth-token)(?:\.(\d+))?$/;

/** É o cookie da sessão (inteiro ou um pedaço)? O code-verifier e os demais não são. */
export function cookieDaSessao(nome: string): boolean {
  return NOME_SESSAO.test(nome);
}

/** Os cookies sem os da sessão: o que um visitante traria. */
export function cookiesDoVisitante<C extends { name: string }>(cookies: readonly C[]): C[] {
  return cookies.filter((c) => !cookieDaSessao(c.name));
}

function deBase64Url(s: string): string {
  const b64 = s.replace(/-/g, "+").replace(/_/g, "/");
  const bin = atob(b64 + "=".repeat((4 - (b64.length % 4)) % 4));
  return new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)));
}

/** As claims do access_token do cookie da sessão; null sem cookie ou ilegível (nunca lança). */
export function claimsDoCookie(cookies: readonly CookieSimples[]): Record<string, unknown> | null {
  try {
    const grupos = new Map<string, { inteiro?: string; pedacos: Map<number, string> }>();
    for (const c of cookies) {
      const m = NOME_SESSAO.exec(c.name);
      if (!m) continue;
      const g = grupos.get(m[1]) ?? { pedacos: new Map<number, string>() };
      if (m[2] === undefined) g.inteiro = c.value;
      else g.pedacos.set(Number(m[2]), c.value);
      grupos.set(m[1], g);
    }
    for (const g of grupos.values()) {
      let valor = g.inteiro;
      if (valor === undefined && g.pedacos.size > 0) {
        const partes: string[] = [];
        for (let i = 0; g.pedacos.has(i); i++) partes.push(g.pedacos.get(i)!);
        valor = partes.join("");
      }
      if (!valor) continue;
      const json = valor.startsWith("base64-") ? deBase64Url(valor.slice(7)) : valor;
      const sessao = JSON.parse(json) as { access_token?: unknown };
      if (typeof sessao?.access_token !== "string") continue;
      const meio = sessao.access_token.split(".")[1];
      if (!meio) continue;
      const claims = JSON.parse(deBase64Url(meio));
      if (claims && typeof claims === "object") return claims as Record<string, unknown>;
    }
    return null;
  } catch {
    return null;
  }
}

/** Uma resposta que sabe apagar cookies (a NextResponse do proxy). */
export type RespostaQueApaga = { cookies: { delete(nome: string): unknown } };

/**
 * E1320 — o caminho de recurso: tira desta resposta os cookies da sessão que o pedido trouxe (o token inteiro e os
 * pedaços; o code-verifier e os demais ficam). Devolve a mesma resposta.
 */
export function apagarCookiesDaSessao<R extends RespostaQueApaga>(pedido: readonly { name: string }[], resposta: R): R {
  for (const c of pedido) if (cookieDaSessao(c.name)) resposta.cookies.delete(c.name);
  return resposta;
}

/**
 * E1320 — sem resposta do Auth, o signOut devolve o erro SEM limpar (auth-js): os cookies da sessão saem à mão, na
 * mesma resposta. Sem erro, o próprio signOut já mandou apagar (pelos cookies do cliente do servidor) e a resposta fica.
 */
export function limparSeASaidaFalhou<R extends RespostaQueApaga>(erroSaida: unknown, pedido: readonly { name: string }[], resposta: R): R {
  return erroSaida ? apagarCookiesDaSessao(pedido, resposta) : resposta;
}
