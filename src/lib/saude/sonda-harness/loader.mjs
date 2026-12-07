// Harness da sonda de saúde (ORDEM-DUET-2052): carrega a rota REAL /api/saude no node --test, resolvendo o "@/" para
// src/. Os clientes do Supabase são os verdadeiros (supabase-js); a rede é que é falsa (globalThis.fetch trocado no
// teste). Não entra no app.
import { existsSync } from "node:fs";
import { dirname, resolve as pr } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const RAIZ = pr(dirname(fileURLToPath(import.meta.url)), "../../../..");

export async function resolve(spec, ctx, next) {
  if (spec === "server-only") return { url: "sonda:server-only", shortCircuit: true };
  if (spec.startsWith("@/")) {
    const base = pr(RAIZ, "src", spec.slice(2));
    for (const ext of ["", ".ts", ".tsx"]) {
      if (/\.\w+$/.test(base + ext) && existsSync(base + ext)) return { url: pathToFileURL(base + ext).href, shortCircuit: true };
    }
  }
  return next(spec, ctx);
}

export async function load(url, ctx, next) {
  if (url === "sonda:server-only") return { format: "module", source: "export {};", shortCircuit: true };
  return next(url, ctx);
}
