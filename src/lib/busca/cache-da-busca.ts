/*
  Cache da /buscar (frente de desempenho, regras do §28). PURO: sem Next, sem sessão, sem chave de serviço.

  O que vai para a cache: só os ENRIQUECIMENTOS dos anúncios que a consulta fresca desta visita já mostrou (avaliações,
  comodidades, acessibilidade, preço justo, pets, internet, nível, ruído, negociação), lidos com a chave anónima.
  O que NUNCA vai: quem aparece (a consulta fresca com a RLS e o filtro de teste), as fotos, a ocupação, e tudo o que se
  lê com a chave de serviço. Assim a cache não afrouxa a segurança das linhas: um anúncio pausado (por exemplo, por
  denúncia de câmara) sai na visita seguinte, com a cache quente ou fria. O HTML não é guardado (a página lê a sessão).

  A chave é um resumo da lista fresca + a versão das linhas (id@updated_at): gravar na linha do anúncio muda a chave e a
  visita seguinte enriquece de novo. Tabelas à parte (avaliações, nível...) esperam no máximo SEGUNDOS_CACHE_BUSCA, ou a
  etiqueta, que as ações invalidam. Leitura com falha não vai para a cache: a visita fica como hoje e a seguinte tenta.
*/
import { createHash } from "node:crypto";

export const ETIQUETA_BUSCA_PUBLICA = "busca-publica";
/** A rede de segurança que a página já declarava (F9: revalidate = 60). */
export const SEGUNDOS_CACHE_BUSCA = 60;
const VERSAO_DO_FORMATO = "busca-publica-enriquecimento-v1";

/** A forma do unstable_cache do Next (injetada: o módulo fica puro e provável no node --test). */
export type Guardar = <T>(fn: () => Promise<T>, chave: string[], opcoes: { tags: string[]; revalidate: number }) => () => Promise<T>;

/** Resumo curto (sha-256) da lista fresca e da versão das linhas: a chave da cache. */
export function digestoDaLista(lista: readonly object[], versao: readonly string[]): string {
  return createHash("sha256").update(JSON.stringify([lista, versao])).digest("hex");
}

/**
 * Envolve o cliente de dados e marca `vigia.falhou` quando uma leitura volta com erro ou rejeita. Só observa: o
 * resultado chega igual a quem a fez (os enriquecimentos continuam best-effort como antes).
 */
export function comVigia<T extends object>(cliente: T, vigia: { falhou: boolean }): T {
  const envolver = <O extends object>(alvo: O): O =>
    new Proxy(alvo, {
      get(t, prop) {
        const v = Reflect.get(t, prop, t) as unknown;
        if (typeof v !== "function") return v;
        if (prop === "then") {
          return (ok?: (r: unknown) => unknown, falha?: (e: unknown) => unknown) =>
            (v as (a: unknown, b: unknown) => Promise<unknown>).call(
              t,
              (r: unknown) => {
                if (r && typeof r === "object" && (r as { error?: unknown }).error) vigia.falhou = true;
                return ok ? ok(r) : r;
              },
              (e: unknown) => {
                vigia.falhou = true;
                if (falha) return falha(e);
                throw e;
              },
            );
        }
        return (...args: unknown[]) => {
          const saida = (v as (...a: unknown[]) => unknown).apply(t, args);
          return saida && typeof saida === "object" ? envolver(saida as object) : saida;
        };
      },
    });
  return envolver(cliente);
}

/** Por anúncio, só os campos que o enriquecimento mudou. Tem de passar por JSON tal e qual (a cache guarda JSON). */
export function diferencas(antes: readonly Record<string, unknown>[], depois: readonly Record<string, unknown>[]): Record<string, Record<string, unknown>> {
  const out: Record<string, Record<string, unknown>> = {};
  for (let i = 0; i < depois.length; i++) {
    const a = antes[i] ?? {};
    const d = depois[i];
    const mudou: Record<string, unknown> = {};
    for (const k of Object.keys(d)) {
      if (JSON.stringify(d[k]) !== JSON.stringify(a[k])) mudou[k] = d[k];
    }
    if (Object.keys(mudou).length) out[String(d.id)] = mudou;
  }
  soJson(out);
  return out;
}

/** Recusa o que não volta igual de JSON (a cache guarda JSON: um Date voltaria texto, um Map voltaria {}). */
function soJson(v: unknown): void {
  if (v === null || typeof v === "string" || typeof v === "boolean") return;
  if (typeof v === "number") {
    if (!Number.isFinite(v)) throw new Error("diferencas: número fora de JSON");
    return;
  }
  if (Array.isArray(v)) return v.forEach(soJson);
  if (v && typeof v === "object" && Object.getPrototypeOf(v) === Object.prototype) return Object.values(v).forEach(soJson);
  throw new Error(`diferencas: só valores de JSON (recebido ${v instanceof Date ? "Date" : typeof v})`);
}

/**
 * Enriquece `lista` (a consulta fresca desta visita) pela cache. Devolve por onde veio:
 *   "cache"       — enriquecido pela cache (guardado agora ou reaproveitado);
 *   "fresco"      — uma leitura falhou: enriquecido nesta visita, como antes, e nada foi guardado;
 *   "sem-cliente" — modo demonstração: nada a fazer.
 */
export async function enriquecerComCache<P extends { id: string }, C extends object>(
  lista: P[],
  dep: { cliente: C | null; enriquecer: (cliente: C, lista: P[]) => Promise<void>; guardar: Guardar; versao: readonly string[] },
): Promise<"cache" | "fresco" | "sem-cliente"> {
  const { cliente, enriquecer, guardar, versao } = dep;
  if (!cliente) return "sem-cliente";
  const base = JSON.parse(JSON.stringify(lista)) as P[];
  try {
    const porId = await guardar(
      async () => {
        const vigia = { falhou: false };
        const copia = JSON.parse(JSON.stringify(base)) as P[];
        await enriquecer(comVigia(cliente, vigia), copia);
        if (vigia.falhou) throw new Error("leitura com falha: fica fora da cache");
        return diferencas(base as unknown as Record<string, unknown>[], copia as unknown as Record<string, unknown>[]);
      },
      [VERSAO_DO_FORMATO, digestoDaLista(base, versao)],
      { tags: [ETIQUETA_BUSCA_PUBLICA], revalidate: SEGUNDOS_CACHE_BUSCA },
    )();
    // Só os anúncios desta lista: a cache enriquece, nunca acrescenta.
    for (const p of lista) Object.assign(p, porId[p.id] ?? {});
    return "cache";
  } catch {
    await enriquecer(cliente, lista);
    return "fresco";
  }
}
