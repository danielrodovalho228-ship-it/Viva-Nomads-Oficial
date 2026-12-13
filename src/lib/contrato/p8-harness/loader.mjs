// Harness de teste (#4563, ponto 8): carrega as acções REAIS registrarContrato (src/lib/data/actions.ts) e
// carregarFechamento (src/lib/data/fechamento-servidor.ts) no node --test, trocando só as bordas por dublês: os clientes
// Supabase da sessão e de serviço (globalThis.__p8Sessao / __p8Admin, o banco falso), o documento das partes, o
// conflito de datas e o aviso. A cópia do aceite, a marca da 0390 e o alerta entram de verdade.
import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import { dirname, resolve as pr } from "node:path";

const RAIZ = pr(dirname(fileURLToPath(import.meta.url)), "../../../..");
const STUBS = {
  "server-only": `export {};`,
  "next/server": `export function after() {} export const NextResponse = { json: (b, i) => ({ body: b, status: i?.status ?? 200 }) };`,
  "next/cache": `export function revalidatePath() {} export function revalidateTag() {} export function unstable_cache(f) { return f; }`,
  "next/headers": `export async function cookies() { return { get() {}, getAll() { return []; }, set() {} }; } export async function headers() { return new Map(); }`,
  "@/lib/supabase/server": `export async function createClient() { return globalThis.__p8Sessao ?? null; }`,
  "@/lib/supabase/admin": `export function createAdminClient() { return globalThis.__p8Admin ?? null; } export { AVATARS_BUCKET } from "@/lib/avatar-image"; export const AVATAR_SIGNED_TTL = 60 * 30;`,
  "@/lib/notifications": `export async function notify(p) { (globalThis.__p8Avisos ??= []).push(p); }`,
  // O CPF sintético que o repositório já usa nos testes (não é de ninguém).
  "@/lib/data/documento-servidor": `const d = { person_type: "pf", cpf: "52998224725" };
    export async function temDocumento() { return true; } export async function lerDocumento() { return d; } export async function lerNotaLocacao() { return null; }`,
  "@/lib/data/documentos-inquilino-servidor": `export async function docsInquilinoCompletos() { return true; }`,
  "@/lib/data/periodo-servidor": `export const MSG_DATAS_SEM_CONFERIR = "sem datas"; export async function conflitoNoImovel() { return null; }`,
};

export async function resolve(spec, ctx, next) {
  if (spec in STUBS) return { url: "p8aceite:" + spec, shortCircuit: true };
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
  if (url.startsWith("p8aceite:")) return { format: "module", source: STUBS[url.slice("p8aceite:".length)], shortCircuit: true };
  if (url.startsWith("file:") && url.endsWith(".json")) return { format: "module", source: `export default ${readFileSync(fileURLToPath(url), "utf8")};`, shortCircuit: true };
  return next(url, ctx);
}
