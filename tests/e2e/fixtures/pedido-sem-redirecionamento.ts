import type { APIRequestContext, PlaywrightWorkerArgs } from "@playwright/test";

/*
  t2047 na prévia: o visitante recebia 307 em vez do 403/405 da rota.
  A causa é o bypass da proteção da prévia da Vercel, não a rota. O playwright.config.ts manda em CADA pedido
  `x-vercel-set-bypass-cookie: true`, que pede à Vercel para gravar o cookie de bypass. Sem o cookie (sessão vazia do
  visitante), a Vercel responde com um redirecionamento para o gravar, em vez da resposta da aplicação. Uma spec que lê o
  código de resposta com `maxRedirects: 0` via esse 307. Localmente e em produção, sem proteção, a rota dava 403 e 405.
  Este pedido leva os mesmos cabeçalhos da suíte (a marca de teste e o `x-vercel-protection-bypass`, que basta para passar
  a proteção em cada pedido), menos o `x-vercel-set-bypass-cookie`. Sem sessão: é o visitante.
*/
export const CABECALHO_GRAVAR_COOKIE_DE_BYPASS = "x-vercel-set-bypass-cookie";

/** Os cabeçalhos da suíte sem o pedido para gravar o cookie de bypass (que faz a Vercel responder com 307). */
export function cabecalhosSemGravarCookie(cabecalhos: Record<string, string> | undefined): Record<string, string> {
  const fora = CABECALHO_GRAVAR_COOKIE_DE_BYPASS.toLowerCase();
  return Object.fromEntries(Object.entries(cabecalhos ?? {}).filter(([nome]) => nome.toLowerCase() !== fora));
}

/** Um contexto de pedidos do visitante (sem sessão) que lê a resposta da aplicação, nunca o 307 do bypass da prévia. */
export async function pedidoDoVisitante(
  playwright: PlaywrightWorkerArgs["playwright"],
  baseURL: string | undefined,
  cabecalhos: Record<string, string> | undefined,
): Promise<APIRequestContext> {
  return playwright.request.newContext({
    baseURL,
    extraHTTPHeaders: cabecalhosSemGravarCookie(cabecalhos),
    storageState: { cookies: [], origins: [] },
  });
}
