// Harness de teste (V4 + V5): carrega o aviso REAL de "confirme o telefone" (definirChaveSms, pedidos-admin.ts) e o REAL
// "meça de novo a internet" (avisosDeRemedicao, internet-medida-servidor.ts) no node --test, trocando só as bordas:
// "server-only", next/cache, a sessão (admin da equipe), o cliente de serviço (globalThis.__v4Admin), o notify (devolve
// globalThis.__v4Resultado, ou lança se for "lança") e as guardas da equipe. Só os testes o registram.
import { existsSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import { dirname, resolve as pr } from "node:path";

const RAIZ = pr(dirname(fileURLToPath(import.meta.url)), "../../../..");
const STUBS = {
  "server-only": `export {};`,
  "next/cache": `export function revalidatePath() {}`,
  "@/lib/supabase/server": `export async function createClient() { return { auth: { getUser: async () => ({ data: { user: { id: "equipe-1" } } }) } }; }`,
  "@/lib/supabase/admin": `export function createAdminClient() { return globalThis.__v4Admin ?? null; }`,
  "@/lib/notifications": `export async function notify(p) {
    (globalThis.__v4Notify ??= []).push(p);
    const r = globalThis.__v4Resultado;
    if (r === "lança") throw new Error("falha forçada no envio");
    return r ?? { email: true, whatsapp: false };
  }`,
  "@/lib/data/admin-guard": `export async function ehAdmin() { return true; }`,
  "@/lib/qa/observador": `export async function recusaObservador() { return null; }`,
  "@/lib/data/chave-sms": `export async function lerChaveSms() { return { ligada: false }; }`,
  "@/lib/data/moderacao-log": `export async function logModeracao() {}`,
  "@/lib/niveis/servidor": `export async function recalcularNivel() {}`,
  "@/lib/integrations/geocoding": `export async function geocodeForSave() { return null; }`,
};

export async function resolve(spec, ctx, next) {
  if (spec in STUBS) return { url: "v4:" + spec, shortCircuit: true };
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
  if (url.startsWith("v4:")) return { format: "module", source: STUBS[url.slice("v4:".length)], shortCircuit: true };
  return next(url, ctx);
}
