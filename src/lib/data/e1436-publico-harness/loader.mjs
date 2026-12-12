// Harness de teste (#4572, mordida da Pista 3): carrega as acções REAIS updateProperty e reativarAnuncio
// (src/lib/data/actions.ts) no node --test, trocando só as bordas por dublês: os clientes Supabase da sessão e de serviço
// (globalThis.__e1436Sessao / __e1436Admin), o aviso e a revalidação. A trava de coerência entra de verdade.
import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import { dirname, resolve as pr } from "node:path";

const RAIZ = pr(dirname(fileURLToPath(import.meta.url)), "../../../..");
const STUBS = {
  "server-only": `export {};`,
  "next/server": `export function after(fn) { return typeof fn === "function" ? fn() : undefined; }`,
  "next/cache": `export function revalidatePath() {} export function revalidateTag() {} export function unstable_cache(f) { return f; }`,
  "next/headers": `export async function cookies() { return { get() {}, getAll() { return []; }, set() {} }; } export async function headers() { return new Map(); }`,
  "@/lib/supabase/server": `export async function createClient() { return globalThis.__e1436Sessao ?? null; }`,
  "@/lib/supabase/admin": `export function createAdminClient() { return globalThis.__e1436Admin ?? null; } export { AVATARS_BUCKET } from "@/lib/avatar-image"; export const AVATAR_SIGNED_TTL = 60 * 30;`,
  "@/lib/notifications": `export async function notify(p) { (globalThis.__e1436Avisos ??= []).push(p); }`,
};

export async function resolve(spec, ctx, next) {
  if (spec in STUBS) return { url: "e1436pub:" + spec, shortCircuit: true };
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
  if (url.startsWith("e1436pub:")) return { format: "module", source: STUBS[url.slice("e1436pub:".length)], shortCircuit: true };
  // O Next importa JSON sem atributo (import x from "./a.json"); o Node exige-o: entra como módulo com o export default.
  if (url.startsWith("file:") && url.endsWith(".json")) return { format: "module", source: `export default ${readFileSync(fileURLToPath(url), "utf8")};`, shortCircuit: true };
  return next(url, ctx);
}
