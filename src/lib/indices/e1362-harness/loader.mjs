// Harness de teste (E1362): carrega a rota REAL dos índices (src/app/api/indices/route.ts) no node --test, trocando só
// next/server (NextResponse.json) e server-only. A leitura do Banco Central, a degradação e a memória entram de verdade; o
// fetch global é trocado pelo próprio teste.
import { existsSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import { dirname, resolve as pr } from "node:path";

const RAIZ = pr(dirname(fileURLToPath(import.meta.url)), "../../../..");

const STUBS = {
  "server-only": `export {};`,
  "next-server": `export const NextResponse = { json(corpo, init) { return { corpo, status: init?.status ?? 200, headers: init?.headers }; } };`,
};

function tentar(base) {
  for (const ext of ["", ".ts", ".tsx", "/index.ts"]) {
    const f = base + ext;
    if (existsSync(f) && /\.\w+$/.test(f)) return f;
  }
  return null;
}

export async function resolve(spec, ctx, next) {
  if (spec === "server-only") return { url: "e1362:server-only", shortCircuit: true };
  if (spec === "next/server") return { url: "e1362:next-server", shortCircuit: true };
  let arquivo = null;
  if (spec.startsWith("@/")) arquivo = tentar(pr(RAIZ, "src", spec.slice(2)));
  else if ((spec.startsWith("./") || spec.startsWith("../")) && ctx.parentURL?.startsWith("file:")) arquivo = tentar(pr(dirname(fileURLToPath(ctx.parentURL)), spec));
  if (arquivo) return { url: pathToFileURL(arquivo).href, shortCircuit: true };
  return next(spec, ctx);
}

export async function load(url, ctx, next) {
  if (url.startsWith("e1362:")) return { format: "module", source: STUBS[url.slice("e1362:".length)], shortCircuit: true };
  return next(url, ctx);
}
