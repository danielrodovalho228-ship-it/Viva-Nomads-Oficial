// Harness de teste (adequação silenciosa): carrega as leituras REAIS (listProperties, getProperty, paresCompat, os avisos
// do nível) no node --test, trocando só as bordas por dublês — server-only, o React cache, os clientes do Supabase (um
// banco em memória: globalThis.__ADQ.sb) e o notify (que regista em globalThis.__ADQ.avisos). Só o teste o regista.
import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import { dirname, resolve as pr } from "node:path";

const RAIZ = pr(dirname(fileURLToPath(import.meta.url)), "../../../..");
const STUBS = {
  "server-only": `export {};`,
  react: `export function cache(f) { return f; }`,
  "next/cache": `export function revalidatePath() {} export function revalidateTag() {} export function unstable_cache(f) { return f; }`,
  "next/headers": `export async function cookies() { return { get() {}, getAll() { return []; }, set() {} }; } export async function headers() { return new Map(); }`,
  "@/lib/supabase/public": `export function createPublicClient() { return globalThis.__ADQ.sb; }`,
  "@/lib/supabase/server": `export async function createClient() { return globalThis.__ADQ.sb; }`,
  "@/lib/supabase/admin": `export function createAdminClient() { return globalThis.__ADQ.sb; } export const AVATARS_BUCKET = "avatars"; export const AVATAR_SIGNED_TTL = 1800;`,
  "@/lib/notifications": `export async function notify(p) { globalThis.__ADQ.avisos.push(p); }`,
  "@/lib/notifications/alertas-operacionais": `export async function alertarFalhaDaVitrine() {} export async function alertarFalhaDaOcupacao() {}`,
};

export async function resolve(spec, ctx, next) {
  if (spec in STUBS) return { url: "adq:" + spec, shortCircuit: true };
  const tentar = (base) => {
    for (const ext of ["", ".ts", ".tsx"]) if (existsSync(base + ext) && /\.\w+$/.test(base + ext)) return pathToFileURL(base + ext).href;
    return null;
  };
  if (spec.startsWith("@/")) {
    const url = tentar(pr(RAIZ, "src", spec.slice(2)));
    if (url) return { url, shortCircuit: true };
  }
  if ((spec.startsWith("./") || spec.startsWith("../")) && ctx.parentURL?.startsWith("file:") && !/\.\w+$/.test(spec)) {
    const url = tentar(pr(dirname(fileURLToPath(ctx.parentURL)), spec));
    if (url) return { url, shortCircuit: true };
  }
  return next(spec, ctx);
}

export async function load(url, ctx, next) {
  if (url.startsWith("adq:")) return { format: "module", source: STUBS[url.slice(4)], shortCircuit: true };
  if (url.startsWith("file:") && url.endsWith(".json")) return { format: "module", source: `export default ${readFileSync(fileURLToPath(url), "utf8")};`, shortCircuit: true };
  return next(url, ctx);
}
