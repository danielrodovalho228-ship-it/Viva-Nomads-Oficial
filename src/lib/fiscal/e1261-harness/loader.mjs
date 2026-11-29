// Harness de teste (E1261 PR 3, ORDEM-DUET 1436): carrega o módulo REAL da emissão (src/lib/fiscal/emitir.ts) no
// node --test, para o termo do encerramento, trocando só as bordas por dublês: o cliente de serviço (o banco falso que o
// teste põe em globalThis.__e1261Admin), o registro único e o gerador de PDF (que só guardam o conteúdo em
// globalThis.__e1261Conteudos) e o envio do e-mail. A conta da caução, a regra do encerramento e o texto do termo
// entram de verdade. Só os testes o registram.
import { existsSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import { dirname, resolve as pr } from "node:path";

const RAIZ = pr(dirname(fileURLToPath(import.meta.url)), "../../../..");
const STUBS = {
  "server-only": `export {};`,
  "@/lib/supabase/admin": `export function createAdminClient() { return globalThis.__e1261Admin ?? null; }`,
  "@/lib/fiscal/pdf": `export async function gerarPdf(conteudo) { (globalThis.__e1261Conteudos ??= []).push(conteudo); return new Uint8Array([37, 80, 68, 70]); }`,
  "@/lib/fiscal/registro": `
    export async function registroDe() { return null; }
    export async function registrarDocumento(_admin, o) {
      const bytes = await o.conteudo({ numero: "DEV-2026-000001", versao: 1, codigo: "TESTE" });
      return { bytes, id: "reg1", numero: "DEV-2026-000001", versao: 1, codigo: "TESTE", hash: "0".repeat(64) };
    }`,
  "@/lib/notifications/email": `export async function sendEmail() { return { ok: true }; }`,
};

export async function resolve(spec, ctx, next) {
  if (spec in STUBS) return { url: "e1261-emitir:" + spec, shortCircuit: true };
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
  if (url.startsWith("e1261-emitir:")) return { format: "module", source: STUBS[url.slice("e1261-emitir:".length)], shortCircuit: true };
  return next(url, ctx);
}
