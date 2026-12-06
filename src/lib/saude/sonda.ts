import { createClient as createSupabaseClient } from "@supabase/supabase-js";

/**
 * ORDEM-DUET-2052 — a sonda de saúde (/api/saude). Duas leituras mínimas, uma com a chave de serviço e outra com a
 * chave pública. Só LÊ: nada aqui grava (nem limite no banco, nem alerta, nem registo) — a sonda tem de funcionar
 * justamente quando a chave de serviço está inválida, e não pode deixar rasto no banco a cada minuto do monitor.
 * O pormenor da falha vai só para a linha crítica no registo; a resposta diz só ok verdadeiro ou falso.
 */

/** Tempo máximo de cada leitura: a sonda desiste e responde 503 (o monitor externo espera ~30 s). */
export const TEMPO_LIMITE_MS = 4000;
/** Pedidos por minuto por IP (o monitor externo e o workflow chamam muito menos). */
export const LIMITE_POR_MINUTO = 30;

const LINHA = "[ALERTA CRÍTICO saude]";

export type Resultado = { ok: true } | { ok: false; falhas: string[] };

/** As duas leituras. Os clientes são criados aqui, a cada chamada, com as variáveis do momento. */
export async function sondar(): Promise<Resultado> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const leituras: [string, string | undefined, string][] = [
    ["chave de serviço", process.env.SUPABASE_SERVICE_ROLE_KEY, "profiles"],
    ["chave pública", process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY, "properties"],
  ];
  const falhas = (await Promise.all(leituras.map(([parte, chave, tabela]) => ler(parte, url, chave, tabela)))).filter(
    (f): f is string => f !== null,
  );
  if (falhas.length === 0) return { ok: true };
  console.error(`${LINHA} a sonda falhou: ${falhas.join("; ")}`);
  return { ok: false, falhas };
}

async function ler(parte: string, url: string | undefined, chave: string | undefined, tabela: string): Promise<string | null> {
  if (!url || !chave) return `${parte}: variável em falta`;
  try {
    const cliente = createSupabaseClient(url, chave, { auth: { persistSession: false, autoRefreshToken: false } });
    const { error } = await cliente.from(tabela).select("id").limit(1).abortSignal(AbortSignal.timeout(TEMPO_LIMITE_MS));
    return error ? `${parte}: ${error.code ? `${error.code} ` : ""}${error.message}` : null;
  } catch (e) {
    return `${parte}: ${e instanceof Error ? e.message : "exceção"}`;
  }
}

/** Limite por IP em memória (por instância). Não usa o limite do banco: esse grava e depende da chave de serviço. */
const janelas = new Map<string, number[]>();
export function dentroDoLimitePorIp(ip: string, agora = Date.now()): boolean {
  const recentes = (janelas.get(ip) ?? []).filter((t) => agora - t < 60_000);
  if (recentes.length >= LIMITE_POR_MINUTO) {
    janelas.set(ip, recentes);
    return false;
  }
  recentes.push(agora);
  janelas.set(ip, recentes);
  if (janelas.size > 5000) janelas.clear(); // não cresce sem fim
  return true;
}

/** O IP do pedido (o primeiro do x-forwarded-for). */
export function ipDoPedido(request: Request): string {
  return (request.headers.get("x-forwarded-for")?.split(",")[0] ?? request.headers.get("x-real-ip") ?? "").trim() || "desconhecido";
}
