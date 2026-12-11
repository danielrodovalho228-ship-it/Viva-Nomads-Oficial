// Harness de teste (E1399): carrega a rotina REAL de eliminação (src/lib/minimizacao/servidor.ts) no node --test.
// Só troca as bordas: "server-only", "next/headers" e os clientes do Supabase (o banco entra como PARÂMETRO da rotina:
// o teste passa um banco falso, em memória). O inventário (config/retencao.ts), as regras e as contagens entram de verdade.
import { existsSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import { dirname, resolve as pr } from "node:path";

const RAIZ = pr(dirname(fileURLToPath(import.meta.url)), "../../../..");

const STUBS = {
  "server-only": "export {};",
  "next/headers": "export async function cookies() { return { getAll: () => [], get: () => undefined, set() {} }; } export async function headers() { return new Headers(); }",
  servidor: "export async function createClient() { return null; }",
  admin: "export function createAdminClient() { return null; }",
};
const TROCAS = new Map([
  [pr(RAIZ, "src/lib/supabase/server.ts"), "servidor"],
  [pr(RAIZ, "src/lib/supabase/admin.ts"), "admin"],
]);

function tentar(base) {
  for (const ext of ["", ".ts", ".tsx", "/index.ts"]) {
    const f = base + ext;
    if (existsSync(f) && /\.\w+$/.test(f)) return f;
  }
  return null;
}

export async function resolve(spec, ctx, next) {
  if (spec === "server-only" || spec === "next/headers") return { url: "e1399:" + spec, shortCircuit: true };
  let arquivo = null;
  if (spec.startsWith("@/")) arquivo = tentar(pr(RAIZ, "src", spec.slice(2)));
  else if ((spec.startsWith("./") || spec.startsWith("../")) && ctx.parentURL?.startsWith("file:")) arquivo = tentar(pr(dirname(fileURLToPath(ctx.parentURL)), spec));
  if (arquivo) {
    const troca = TROCAS.get(arquivo);
    if (troca) return { url: "e1399:" + troca, shortCircuit: true };
    return { url: pathToFileURL(arquivo).href, shortCircuit: true };
  }
  return next(spec, ctx);
}

export async function load(url, ctx, next) {
  if (url.startsWith("e1399:")) return { format: "module", source: STUBS[url.slice("e1399:".length)], shortCircuit: true };
  return next(url, ctx);
}
