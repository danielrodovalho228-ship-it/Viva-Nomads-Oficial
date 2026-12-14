/*
  Segurança F2c — o registo da entrada pelo navegador, uma vez por sessão. Puro (o auth-provider usa).
  Cura do lab-critico do #4714: o supabase-js emite SIGNED_IN também quando RESTAURA a sessão guardada (cada carga de
  página e cada volta à aba), não só no login. Chamar registrarEntrada() em todo SIGNED_IN punha uma ação de servidor
  (minhas_sessoes + leituras e escritas com a chave de serviço) em cada página de quem tem sessão. Agora o navegador
  guarda o session_id da última sessão registada e só regista uma sessão nova (login, link de recuperação).
  As entradas com senha, social e por link já se registam no servidor (registrar-entrada-servidor.ts); o registo do
  navegador é idempotente (upserts) e cobre o que nasce no navegador (código, recuperação).
*/
export const CHAVE_ENTRADA_REGISTADA = "vn-entrada-registada";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** O session_id do token de acesso (só um UUID vale). Só deduplica: não confere a assinatura nem decide acesso. */
export function sessaoIdNoNavegador(token: string | null | undefined): string | null {
  if (!token) return null;
  try {
    const parte = (token.split(".")[1] ?? "").replace(/-/g, "+").replace(/_/g, "/");
    const payload = JSON.parse(atob(parte + "=".repeat((4 - (parte.length % 4)) % 4))) as { session_id?: unknown };
    return typeof payload.session_id === "string" && UUID.test(payload.session_id) ? payload.session_id : null;
  } catch {
    return null;
  }
}

/** Regista quando a sessão é outra que a última registada; sem session_id legível, regista (o servidor é idempotente). */
export function entradaPorRegistar(sessaoId: string | null, ultima: string | null): boolean {
  return sessaoId === null || sessaoId !== ultima;
}
