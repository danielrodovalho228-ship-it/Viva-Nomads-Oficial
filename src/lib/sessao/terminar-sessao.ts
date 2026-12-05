import { ESCOPO_EXPIRACAO_24H, ESCOPO_SAIR, type EscopoSaida } from "./escopo-saida.ts";

/**
 * E1319 (julgamento do coordenador, ORDEM-DUET-1854) — às 24 horas a sessão termina DE FACTO, mesmo sem rede.
 * O signOut do auth-js, com sessão guardada, chama primeiro o Auth; se a rede falha ("Failed to fetch") devolve o erro
 * SEM apagar a sessão — a pessoa voltava logada. Por isso a ordem é:
 *  1. limpeza local, sem rede, e espera-se por ela: tiram-se os cookies da sessão (o armazenamento do cliente do
 *     navegador) e o signOut, já sem sessão guardada, só limpa o resto e avisa as outras abas (SIGNED_OUT);
 *  2. tenta-se revogar a sessão no servidor do Auth com o token lido antes, sem bloquear;
 *  3. só então quem chamou navega ou atualiza a página.
 * Escopo das 24h (E391): local — este aparelho só. O erro da limpeza local não se engole: sobe a quem chamou.
 * E1321: o "Sair" à mão usa a MESMA sequência (sairDeFacto), com o escopo do Sair (local). Uma sequência só.
 */
export type AuthParaSaida = {
  signOut(o: { scope: EscopoSaida }): Promise<{ error: unknown }>;
  admin: { signOut(jwt: string, scope?: EscopoSaida): Promise<{ data: unknown; error: unknown }> };
};
export type DocumentoComCookies = { cookie: string };

const COOKIE_DA_SESSAO = /^sb-.+-auth-token(?:\.\d+|-code-verifier)?$/;
const PEDACO = /^(sb-.+-auth-token)(?:\.(\d+))?$/;
const PREFIXO_BASE64 = "base64-";

function pares(documentCookie: string): [string, string][] {
  return documentCookie
    .split(";")
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p) => {
      const i = p.indexOf("=");
      return (i < 0 ? [p, ""] : [p.slice(0, i), p.slice(i + 1)]) as [string, string];
    });
}

/** Os nomes dos cookies da sessão do Supabase (a chave, os pedaços .0/.1/… e o code-verifier). */
export function cookiesDaSessao(documentCookie: string): string[] {
  return pares(documentCookie)
    .map(([n]) => n)
    .filter((n) => COOKIE_DA_SESSAO.test(n));
}

function base64urlParaTexto(s: string): string {
  const b64 = s.replace(/-/g, "+").replace(/_/g, "/");
  const bin = atob(b64 + "=".repeat((4 - (b64.length % 4)) % 4));
  return new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)));
}

/** O access_token guardado nos cookies, lido sem rede (inteiro ou em pedaços). Qualquer falha → null. */
export function tokenDosCookies(documentCookie: string): string | null {
  try {
    const inteiro = new Map<string, string>();
    const pedacos = new Map<string, [number, string][]>();
    for (const [nome, valor] of pares(documentCookie)) {
      const m = PEDACO.exec(nome);
      if (!m) continue;
      if (m[2] === undefined) inteiro.set(m[1], valor);
      else pedacos.set(m[1], [...(pedacos.get(m[1]) ?? []), [Number(m[2]), valor]]);
    }
    const [chave] = [...inteiro.keys(), ...pedacos.keys()];
    if (!chave) return null;
    let valor = inteiro.get(chave) ?? (pedacos.get(chave) ?? []).sort((a, b) => a[0] - b[0]).map(([, v]) => v).join("");
    valor = decodeURIComponent(valor);
    const json = valor.startsWith(PREFIXO_BASE64) ? base64urlParaTexto(valor.slice(PREFIXO_BASE64.length)) : valor;
    const token = (JSON.parse(json) as { access_token?: unknown }).access_token;
    return typeof token === "string" && token ? token : null;
  } catch {
    return null;
  }
}

function documentoDaPagina(): DocumentoComCookies {
  return document;
}

/** Tira os cookies da sessão deste aparelho (sem rede). */
export function apagarCookiesDaSessao(doc: DocumentoComCookies = documentoDaPagina()): void {
  for (const nome of cookiesDaSessao(doc.cookie)) doc.cookie = `${nome}=; Max-Age=0; path=/; SameSite=Lax`;
}

/** A sequência da saída de facto (E1319), uma vez, para as duas saídas deste aparelho. */
async function terminarDeFacto(auth: AuthParaSaida, escopo: EscopoSaida, doc: DocumentoComCookies): Promise<void> {
  const token = tokenDosCookies(doc.cookie);
  // 1. local, sem rede — e espera-se
  apagarCookiesDaSessao(doc);
  const { error } = await auth.signOut({ scope: escopo });
  if (error) throw error;
  // 2. o servidor do Auth, sem bloquear
  if (token) void auth.admin.signOut(token, escopo).catch(() => {});
}

/** E1319 — às 24 horas. */
export async function terminarSessaoPorTempo(auth: AuthParaSaida, doc: DocumentoComCookies = documentoDaPagina()): Promise<void> {
  return terminarDeFacto(auth, ESCOPO_EXPIRACAO_24H, doc);
}

/** E1321 — o "Sair" à mão (menu da Conta e casca do painel): a mesma saída de facto, só este aparelho. */
export async function sairDeFacto(auth: AuthParaSaida, doc: DocumentoComCookies = documentoDaPagina()): Promise<void> {
  return terminarDeFacto(auth, ESCOPO_SAIR, doc);
}
