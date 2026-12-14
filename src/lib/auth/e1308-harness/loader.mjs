// Harness de teste (fecho da Pista 3, PR 4336): carrega a rota REAL da volta do login (src/app/auth/callback/route.ts)
// no node --test, trocando só as bordas: next/server (NextResponse.redirect), o cliente da sessão
// (createClient → globalThis.__e1308Sessao), o cliente admin (createAdminClient → globalThis.__e1308Admin) e a chave
// do cadastro fechado (cadastroFechado → globalThis.__e1308Fechado). As peças de entrada-social entram de verdade.
import { existsSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import { dirname, resolve as pr } from "node:path";

const RAIZ = pr(dirname(fileURLToPath(import.meta.url)), "../../../..");

const STUBS = {
  "server-only": `export {};`,
  "next-server": `export const NextResponse = { redirect(u) { return { redirect: String(u) }; } };`,
  servidor: `export async function createClient() { return globalThis.__e1308Sessao ?? null; }`,
  admin: `export function createAdminClient() { return globalThis.__e1308Admin ?? null; }`,
  integracoes: `export function cadastroFechado() { return globalThis.__e1308Fechado === true; }`,
  // Segurança F2c (remordida da Pista 3, #4720): o registo da entrada é uma borda aqui; cada chamada fica registada.
  entrada: `export async function registrarEntradaNoLogin(quem, token, ua) { (globalThis.__e1308Entradas ??= []).push({ quem, token, ua }); }`,
};

const TROCAS = new Map([
  [pr(RAIZ, "src/lib/supabase/server.ts"), "servidor"],
  [pr(RAIZ, "src/lib/supabase/admin.ts"), "admin"],
  [pr(RAIZ, "src/lib/integracoes.ts"), "integracoes"],
  [pr(RAIZ, "src/lib/seguranca/registrar-entrada-servidor.ts"), "entrada"],
]);

function tentar(base) {
  for (const ext of ["", ".ts", ".tsx", "/index.ts"]) {
    const f = base + ext;
    if (existsSync(f) && /\.\w+$/.test(f)) return f;
  }
  return null;
}

export async function resolve(spec, ctx, next) {
  if (spec === "server-only") return { url: "e1308:server-only", shortCircuit: true };
  if (spec === "next/server") return { url: "e1308:next-server", shortCircuit: true };
  let arquivo = null;
  if (spec.startsWith("@/")) arquivo = tentar(pr(RAIZ, "src", spec.slice(2)));
  else if ((spec.startsWith("./") || spec.startsWith("../")) && ctx.parentURL?.startsWith("file:")) arquivo = tentar(pr(dirname(fileURLToPath(ctx.parentURL)), spec));
  if (arquivo) {
    const troca = TROCAS.get(arquivo);
    if (troca) return { url: "e1308:" + troca, shortCircuit: true };
    return { url: pathToFileURL(arquivo).href, shortCircuit: true };
  }
  return next(spec, ctx);
}

export async function load(url, ctx, next) {
  if (url.startsWith("e1308:")) return { format: "module", source: STUBS[url.slice("e1308:".length)], shortCircuit: true };
  return next(url, ctx);
}
