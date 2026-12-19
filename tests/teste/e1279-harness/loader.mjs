// Harness de teste (E1279, t1827): carrega a rota REAL src/app/api/auth/codigo/route.ts no node --test, trocando só as
// bordas por dublês: a resposta do Next (NextResponse.json), o cliente de serviço (globalThis.__e1279Admin), o limite de
// envios (sempre livre) e o envio do código (grava em globalThis.__e1279Enviados). As guardas de domínio, o resolvedor
// simulado, as integrações e o cadastro fechado entram de verdade.
import { existsSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import { dirname, resolve as pr } from "node:path";

const RAIZ = pr(dirname(fileURLToPath(import.meta.url)), "../../..");
const STUBS = {
  "server-only": `export {};`,
  "next/server": `export const NextResponse = {
    json(body, init) { return { status: init?.status ?? 200, body }; },
  };`,
  "@/lib/supabase/server": `export async function createClient() { return null; }`,
  "@/lib/supabase/admin": `export function createAdminClient() { return globalThis.__e1279Admin ?? null; }`,
  "@/lib/limites": `export function ipHash() { return "ip"; }
  export async function situacaoLimite() { return { bloqueado: false }; }`,
  "@/lib/seguranca/codigo-acesso": `export async function avaliarEnvioCodigo() { return true; }
  export function mensagemEnvioCodigo() { return null; }
  export const MSG_MUITOS_ENVIOS = "muitos envios";
  export function ehEsperaDeEnvio(msg) { return msg === "muitos envios"; }`,
  "@/lib/auth/codigo-por-email": `export async function enviarCodigoPorEmail(_admin, email, novo) {
    (globalThis.__e1279Enviados ??= []).push({ email, novo });
    return true;
  }`,
};

export async function resolve(spec, ctx, next) {
  if (spec in STUBS) return { url: "e1279:" + spec, shortCircuit: true };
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
  if (url.startsWith("e1279:")) return { format: "module", source: STUBS[url.slice("e1279:".length)], shortCircuit: true };
  return next(url, ctx);
}
