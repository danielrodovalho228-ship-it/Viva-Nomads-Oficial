// Harness de teste (Pista 3, mordida do #4619): corre a rota REAL /api/cron/documentos-pagamentos no node --test, com
// dublês nas bordas: a resposta do Next (NextResponse.json → { status, body }), o cliente de serviço
// (globalThis.__e4619.admin), o modo das integrações simuladas (globalThis.__e4619.simuladas) e a verificação diária
// (regista o `agora` recebido; devolve globalThis.__e4619.resultado). Só os testes o registram.
import { existsSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import { dirname, resolve as pr } from "node:path";

const RAIZ = pr(dirname(fileURLToPath(import.meta.url)), "../../../..");
const STUBS = {
  "server-only": `export {};`,
  "next/server": `export const NextResponse = { json: (body, init) => ({ status: init?.status ?? 200, body }) };`,
  "@/lib/supabase/admin": `export function createAdminClient() { return globalThis.__e4619?.admin ?? null; }`,
  "@/lib/integracoes": `export function integracoesSimuladas() { return globalThis.__e4619?.simuladas === true; }`,
  "@/lib/fiscal/verificacao-diaria": `
    export async function verificarDocumentosDosPagamentos(_admin, agora) {
      (globalThis.__e4619.chamadas ??= []).push(agora);
      return globalThis.__e4619.resultado;
    }`,
};

export async function resolve(spec, ctx, next) {
  if (spec in STUBS) return { url: "e4619-rota:" + spec, shortCircuit: true };
  if (spec.startsWith("@/")) {
    const base = pr(RAIZ, "src", spec.slice(2));
    for (const ext of ["", ".ts", ".tsx"]) if (existsSync(base + ext) && /\.\w+$/.test(base + ext)) return { url: pathToFileURL(base + ext).href, shortCircuit: true };
  }
  return next(spec, ctx);
}

export async function load(url, ctx, next) {
  if (url.startsWith("e4619-rota:")) return { format: "module", source: STUBS[url.slice("e4619-rota:".length)], shortCircuit: true };
  return next(url, ctx);
}
