// Harness de teste (E1460 fatia 3): carrega o anexo REAL do documento do contador (src/lib/fiscal/anexo-contador-servidor.ts)
// e a emissão REAL (emitir.ts) no node --test, trocando só as bordas: "server-only", o cliente de serviço
// (globalThis.__e1460f3Admin), o registro único, o gerador de PDF e o envio do e-mail. Só os testes o registram.
import { existsSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import { dirname, resolve as pr } from "node:path";

const RAIZ = pr(dirname(fileURLToPath(import.meta.url)), "../../../..");
const STUBS = {
  "server-only": `export {};`,
  "@/lib/supabase/admin": `export function createAdminClient() { return globalThis.__e1460f3Admin ?? null; }`,
  "@/lib/fiscal/pdf": `export async function gerarPdf(conteudo) { (globalThis.__e1460f3Conteudos ??= []).push(conteudo); return new Uint8Array([37, 80, 68, 70]); }`,
  "@/lib/fiscal/registro": `
    export async function registroDe() { return null; }
    export async function registrarDocumento(_admin, o) {
      const bytes = await o.conteudo({ numero: "REC-2026-000001", versao: 1, codigo: "TESTE" });
      return { bytes, id: "reg1", numero: "REC-2026-000001", versao: 1, codigo: "TESTE", hash: "0".repeat(64) };
    }`,
  "@/lib/notifications/email": `export async function sendEmail() { return { ok: true, id: "re_teste" }; }`,
};

export async function resolve(spec, ctx, next) {
  if (spec in STUBS) return { url: "e1460f3:" + spec, shortCircuit: true };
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
  if (url.startsWith("e1460f3:")) return { format: "module", source: STUBS[url.slice("e1460f3:".length)], shortCircuit: true };
  return next(url, ctx);
}
