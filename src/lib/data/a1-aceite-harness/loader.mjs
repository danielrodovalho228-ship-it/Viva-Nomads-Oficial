// Harness de teste (#4563, achado A1 da Pista 3): carrega a acção REAL aceitarCandidatura (src/lib/data/leads-actions.ts)
// no node --test, trocando só as bordas por dublês: os clientes Supabase da sessão e de serviço (globalThis.__a1Sessao /
// __a1Admin), a taxa e o plano do dono, o documento do dono, as datas e o aviso. A cópia do aceite
// (valores-do-aceite-servidor.ts) e as suas regras entram de verdade.
import { existsSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import { dirname, resolve as pr } from "node:path";

const RAIZ = pr(dirname(fileURLToPath(import.meta.url)), "../../../..");
const STUBS = {
  "server-only": `export {};`,
  "next/server": `export function after(fn) { return typeof fn === "function" ? fn() : undefined; }`,
  "next/cache": `export function revalidatePath() {} export function revalidateTag() {} export function unstable_cache(f) { return f; }`,
  "next/headers": `export async function cookies() { return { get() {}, getAll() { return []; }, set() {} }; } export async function headers() { return new Map(); }`,
  "@/lib/supabase/server": `export async function createClient() { return globalThis.__a1Sessao ?? null; }`,
  "@/lib/supabase/admin": `export function createAdminClient() { return globalThis.__a1Admin ?? null; } export { AVATARS_BUCKET } from "@/lib/avatar-image"; export const AVATAR_SIGNED_TTL = 60 * 30;`,
  "@/lib/notifications": `export async function notify(p) { (globalThis.__a1Avisos ??= []).push(p); }`,
  "@/lib/data/candidatura-email": `export async function corpoDoEmailDaCandidatura() { return null; }`,
  "@/lib/data/plano-efetivo": `export async function planoDoProprietario() { return "essencial"; }`,
  "@/lib/cobranca/taxa-servidor": `export const MSG_TAXA_SEM_LEITURA = "sem taxa";
    export async function taxaDoDonoAgora() { return { taxa: 0.1, origem: "faixa", faixaNoFechamento: { taxa: 0.1 } }; }`,
  "@/lib/data/documento-servidor": `export async function temDocumento() { return true; } export async function lerDocumento() { return null; }`,
  "@/lib/data/periodo-servidor": `export const MSG_DATAS_SEM_CONFERIR = "sem datas"; export async function conflitoNoImovel() { return null; }`,
};

export async function resolve(spec, ctx, next) {
  if (spec in STUBS) return { url: "a1aceite:" + spec, shortCircuit: true };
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
  if (url.startsWith("a1aceite:")) return { format: "module", source: STUBS[url.slice("a1aceite:".length)], shortCircuit: true };
  return next(url, ctx);
}
