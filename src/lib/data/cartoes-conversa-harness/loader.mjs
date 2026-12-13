// Harness de teste (Mensagens, fatia 1): carrega a leitura REAL dos cartões (cartoesDaConversa) no node --test, trocando
// só as bordas por dublês — server-only, o React cache, o next/cache e os clientes do Supabase (um banco em memória em
// globalThis.__CC.sb, que regista toda leitura e toda tentativa de escrita). Só o teste o regista.
import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import { dirname, resolve as pr } from "node:path";

const RAIZ = pr(dirname(fileURLToPath(import.meta.url)), "../../../..");
const STUBS = {
  "server-only": `export {};`,
  react: `export function cache(f) { return f; }`,
  "next/cache": `export function revalidatePath() {} export function revalidateTag() {} export function unstable_cache(f) { return f; }`,
  "next/headers": `export async function cookies() { return { get() {}, getAll() { return []; }, set() {} }; } export async function headers() { return new Map(); }`,
  "next/server": `export function after() {} export const NextResponse = {};`,
  "@/lib/supabase/server": `export async function createClient() { return globalThis.__CC.sb; }`,
  "@/lib/supabase/admin": `export function createAdminClient() { return globalThis.__CC.sb; } export const AVATARS_BUCKET = "avatars"; export const AVATAR_SIGNED_TTL = 1800;`,
  "@/lib/notifications": `export async function notify() { throw new Error("a leitura dos cartões não avisa ninguém"); }`,
};

export async function resolve(spec, ctx, next) {
  if (spec in STUBS) return { url: "cc:" + spec, shortCircuit: true };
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
  if (url.startsWith("cc:")) return { format: "module", source: STUBS[url.slice(3)], shortCircuit: true };
  if (url.startsWith("file:") && url.endsWith(".json")) return { format: "module", source: `export default ${readFileSync(fileURLToPath(url), "utf8")};`, shortCircuit: true };
  return next(url, ctx);
}
