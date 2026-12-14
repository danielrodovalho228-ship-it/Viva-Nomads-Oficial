// Harness de teste (Pista 3, mordida do #4603): carrega o propostas-actions.ts REAL no node --test e troca só as bordas:
// a sessão (createClient / usuarioDaLeitura devolvem globalThis.__e4603.user), o cliente de serviço (o banco falso em
// globalThis.__e4603.admin), o cache do Next e o envio de avisos. As leituras (dadosNovaProposta, o reenvio) correm de
// verdade sobre o banco falso. Só os testes o registram.
import { existsSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import { dirname, resolve as pr } from "node:path";

const RAIZ = pr(dirname(fileURLToPath(import.meta.url)), "../../../..");
const STUBS = {
  "server-only": `export {};`,
  "next/cache": `export function revalidatePath() {} export function revalidateTag() {} export function unstable_noStore() {}`,
  "next/headers": `export async function cookies() { return { getAll: () => [], get: () => undefined, set() {} }; } export async function headers() { return new Map(); }`,
  "@/lib/supabase/server": `export async function createClient() { return globalThis.__e4603?.user ? {} : null; }`,
  "@/lib/supabase/admin": `export function createAdminClient() { return globalThis.__e4603?.admin ?? null; } export const AVATARS_BUCKET = "avatars"; export const AVATAR_SIGNED_TTL = 1800;`,
  "@/lib/supabase/usuario-da-leitura": `export const MSG_SESSAO_NAO_CONFIRMADA = "x"; export class SessaoNaoConfirmada extends Error {} export async function usuarioDaLeitura() { return globalThis.__e4603?.user ?? null; }`,
  "@/lib/notifications": `export async function notify() { return { email: true }; }`,
};

export async function resolve(spec, ctx, next) {
  if (spec in STUBS) return { url: "e4603:" + spec, shortCircuit: true };
  const tentar = (base) => {
    for (const ext of ["", ".ts", ".tsx"]) if (existsSync(base + ext) && /\.\w+$/.test(base + ext)) return pathToFileURL(base + ext).href;
    return null;
  };
  if (spec.startsWith("@/")) {
    const url = tentar(pr(RAIZ, "src", spec.slice(2))) ?? tentar(pr(RAIZ, "src", spec.slice(2), "index"));
    if (url) return { url, shortCircuit: true };
  }
  if ((spec.startsWith("./") || spec.startsWith("../")) && ctx.parentURL?.startsWith("file:") && !/\.\w+$/.test(spec)) {
    const base = pr(dirname(fileURLToPath(ctx.parentURL)), spec);
    const url = tentar(base) ?? tentar(pr(base, "index"));
    if (url) return { url, shortCircuit: true };
  }
  return next(spec, ctx);
}

export async function load(url, ctx, next) {
  if (url.startsWith("e4603:")) return { format: "module", source: STUBS[url.slice("e4603:".length)], shortCircuit: true };
  return next(url, ctx);
}
