// Pista 3 (#4621): carrega o emitir.ts REAL (com o registro, o PDF e a guarda de duplicidade reais) no node --test,
// trocando só as bordas: o cliente de serviço (globalThis.__p3Admin, o banco falso) e o envio de e-mail (com atraso).
import { existsSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import { dirname, resolve as pr } from "node:path";
const RAIZ = pr(dirname(fileURLToPath(import.meta.url)), "../../../..");
const STUBS = {
  "server-only": `export {};`,
  "@/lib/supabase/admin": `export function createAdminClient() { return globalThis.__p3Admin ?? null; }`,
  "@/lib/notifications/email": `export async function sendEmail(m) { await new Promise((r) => setTimeout(r, globalThis.__p3AtrasoEmail ?? 0)); (globalThis.__p3Emails ??= []).push(m.to); return { id: "re_" + (globalThis.__p3Emails.length) }; }`,
  "@/lib/notifications/montar-email": `export function emailDocumentoFiscal() { return { assunto: "a", html: "h", text: "t", imagem: null }; } export function nomeDoPdf(t, n) { return n + ".pdf"; }`,
};
export async function resolve(spec, ctx, next) {
  if (spec in STUBS) return { url: "p3stub:" + spec, shortCircuit: true };
  const tentar = (base) => { for (const ext of ["", ".ts", ".tsx"]) if (existsSync(base + ext) && /\.\w+$/.test(base + ext)) return pathToFileURL(base + ext).href; return null; };
  if (spec.startsWith("@/")) { const url = tentar(pr(RAIZ, "src", spec.slice(2))); if (url) return { url, shortCircuit: true }; }
  if ((spec.startsWith("./") || spec.startsWith("../")) && ctx.parentURL?.startsWith("file:") && !/\.\w+$/.test(spec)) { const url = tentar(pr(dirname(fileURLToPath(ctx.parentURL)), spec)); if (url) return { url, shortCircuit: true }; }
  return next(spec, ctx);
}
export async function load(url, ctx, next) {
  if (url.startsWith("p3stub:")) return { format: "module", source: STUBS[url.slice(7)], shortCircuit: true };
  return next(url, ctx);
}
