// Harness do fecho da Pista 3 (PR 4300): carrega as ações REAIS da assinatura (contrato-assinar-actions) no node --test,
// trocando só as bordas por dublês (o cliente da sessão e o de serviço, o limite, o Next). Copiado do e1240-checkin-harness.
// Harness de teste (E1240, ESPEC-E1240 v5, secção 5.2): carrega as ações REAIS das instruções de entrada
// (src/lib/data/checkin-actions.ts: instrucoesDoContrato e salvarInstrucoesEntrada) no node --test, trocando só as
// bordas por dublês: o cliente Supabase da sessão e o de serviço (globalThis.__f4300Sessao / __f4300Admin), o limite de
// tentativas (sempre deixa passar) e a revalidação do Next. A validação, a regra da âncora e a gravação entram de verdade.
import { existsSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import { dirname, resolve as pr } from "node:path";

const RAIZ = pr(dirname(fileURLToPath(import.meta.url)), "../../../..");
const STUBS = {
  "server-only": `export {};`,
  "next/cache": `export function revalidatePath() {}`,
  "@/lib/supabase/server": `export async function createClient() { return globalThis.__f4300Sessao ?? null; }`,
  // Code 2 (declarado): o caminho deixa de ser o da máquina da Pista 3 (/tmp/caca2) e passa a ser a raiz deste repositório.
  "@/lib/supabase/admin": `export * from "${pathToFileURL(pr(RAIZ, "src/lib/supabase/admin.ts")).href}"; export function createAdminClient() { return globalThis.__f4300Admin ?? null; }`,
  "next/server": `export const after = (f) => {}; export class NextResponse {}`,
  "next/headers": `export async function headers() { return new Map(); } export async function cookies() { return { get() {}, set() {} }; }`,
  "next/navigation": `export function redirect() { throw new Error("redirect"); } export function notFound() { throw new Error("notFound"); }`,
  "@/lib/limites": `export const HORA = 3600; export async function consumirLimite() { return true; }`,
};

export async function resolve(spec, ctx, next) {
  if (spec in STUBS) return { url: "fecho-4300:" + spec, shortCircuit: true };
  const tentar = (base) => {
    for (const ext of ["", ".ts", ".tsx", "/index.ts", "/index.tsx"]) if (existsSync(base + ext) && /\.\w+$/.test(base + ext)) return pathToFileURL(base + ext).href;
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
  if (url.endsWith(".json") && url.startsWith("file:")) return next(url, { ...ctx, importAttributes: { type: "json" } });
  if (url.startsWith("fecho-4300:")) return { format: "module", source: STUBS[url.slice("fecho-4300:".length)], shortCircuit: true };
  return next(url, ctx);
}
