// Harness de teste (E1375): carrega a rota REAL do formulário das carteiras (src/app/api/plano-gestor/route.ts) no node --test,
// trocando só as bordas: next/server (NextResponse.json), o envio do e-mail (guarda cada envio em globalThis.__e1375Envios) e o
// limite por IP (sempre livre). A chave, a validação e a recusa entram de verdade.
import { existsSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import { dirname, resolve as pr } from "node:path";

const RAIZ = pr(dirname(fileURLToPath(import.meta.url)), "../../../..");

const STUBS = {
  "server-only": `export {};`,
  "next-server": `export const NextResponse = { json(corpo, init) { return { corpo, status: init?.status ?? 200 }; } };`,
  email: `export async function sendEmail(m) { (globalThis.__e1375Envios ??= []).push(m); return { demo: false }; }`,
  limites: `export const HORA = 3600; export const DIA = 86400; export function ipHash() { return "ip"; } export async function consumirLimite() { return true; }`,
};

const TROCAS = new Map([
  [pr(RAIZ, "src/lib/notifications/email.ts"), "email"],
  [pr(RAIZ, "src/lib/limites.ts"), "limites"],
]);

function tentar(base) {
  for (const ext of ["", ".ts", ".tsx", "/index.ts"]) {
    const f = base + ext;
    if (existsSync(f) && /\.\w+$/.test(f)) return f;
  }
  return null;
}

export async function resolve(spec, ctx, next) {
  if (spec === "server-only") return { url: "e1375:server-only", shortCircuit: true };
  if (spec === "next/server") return { url: "e1375:next-server", shortCircuit: true };
  let arquivo = null;
  if (spec.startsWith("@/")) arquivo = tentar(pr(RAIZ, "src", spec.slice(2)));
  else if ((spec.startsWith("./") || spec.startsWith("../")) && ctx.parentURL?.startsWith("file:")) arquivo = tentar(pr(dirname(fileURLToPath(ctx.parentURL)), spec));
  if (arquivo) {
    const troca = TROCAS.get(arquivo);
    if (troca) return { url: "e1375:" + troca, shortCircuit: true };
    return { url: pathToFileURL(arquivo).href, shortCircuit: true };
  }
  return next(spec, ctx);
}

export async function load(url, ctx, next) {
  if (url.startsWith("e1375:")) return { format: "module", source: STUBS[url.slice("e1375:".length)], shortCircuit: true };
  return next(url, ctx);
}
