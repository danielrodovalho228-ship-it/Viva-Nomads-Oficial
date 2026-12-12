// Harness de teste (E1453): carrega as acções REAIS requestLead e registrarContrato (src/lib/data/actions.ts) e
// solicitarReserva (src/lib/data/reservas-actions.ts) no node --test, trocando só as bordas por dublês: os clientes
// Supabase da sessão e de serviço (globalThis.__e1453Sessao / __e1453Admin), o aviso e o Next. A regra do prazo entra de verdade.
import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import { dirname, resolve as pr } from "node:path";

const RAIZ = pr(dirname(fileURLToPath(import.meta.url)), "../../../..");
const STUBS = {
  "server-only": `export {};`,
  "next/server": `export function after(fn) { return typeof fn === "function" ? fn() : undefined; }`,
  "next/cache": `export function revalidatePath() {} export function revalidateTag() {} export function unstable_cache(f) { return f; }`,
  "next/headers": `export async function cookies() { return { get() {}, getAll() { return []; }, set() {} }; } export async function headers() { return new Map(); }`,
  "@/lib/supabase/server": `export async function createClient() { return globalThis.__e1453Sessao ?? null; }`,
  "@/lib/supabase/admin": `export function createAdminClient() { return globalThis.__e1453Admin ?? null; } export { AVATARS_BUCKET } from "@/lib/avatar-image"; export const AVATAR_SIGNED_TTL = 60 * 30;`,
  "@/lib/notifications": `export async function notify(p) { (globalThis.__e1453Avisos ??= []).push(p); }`,
};

export async function resolve(spec, ctx, next) {
  if (spec in STUBS) return { url: "e1453pz:" + spec, shortCircuit: true };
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
  if (url.startsWith("e1453pz:")) return { format: "module", source: STUBS[url.slice("e1453pz:".length)], shortCircuit: true };
  // O Next importa JSON sem atributo (import x from "./a.json"); o Node exige-o: entra como módulo com o export default.
  if (url.startsWith("file:") && url.endsWith(".json")) return { format: "module", source: `export default ${readFileSync(fileURLToPath(url), "utf8")};`, shortCircuit: true };
  return next(url, ctx);
}
