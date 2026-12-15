// Harness de teste (remordida da Pista 3 no #4720): carrega a rota REAL /api/auth/entrar e o registo REAL da entrada
// (registrar-entrada-servidor.ts) no node --test, trocando só as bordas por dublês:
//   - a sessão do servidor (globalThis.__reSessao) e o cliente de serviço (globalThis.__reAdmin);
//   - o envio de e-mail (cada envio fica em globalThis.__reEmails);
//   - o limite de tentativas (sempre permite) e o NextResponse (devolve { status, body }).
import { existsSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import { dirname, resolve as pr } from "node:path";

const RAIZ = pr(dirname(fileURLToPath(import.meta.url)), "../../../..");
const STUBS = {
  "server-only": `export {};`,
  "next/server": `export class NextResponse { static json(body, init) { return { status: init?.status ?? 200, body }; } }`,
  "@/lib/supabase/server": `export async function createClient() { return globalThis.__reSessao ?? null; }`,
  "@/lib/supabase/admin": `export function createAdminClient() { return globalThis.__reAdmin ?? null; }`,
  "@/lib/notifications/email": `export async function sendEmail(m) { (globalThis.__reEmails ??= []).push(m); return { ok: true }; }`,
  "@/lib/conta/apagar-conta-servidor": `export function htmlDoTexto(t) { return "<p>" + t + "</p>"; }`,
  "@/lib/limites": `export function ipHash() { return "ip"; } export const situacaoLimite = {};`,
  "@/lib/seguranca/limite-login": `export async function avaliarTentativaLogin() { return { permitido: true }; } export const MSG_LOGIN_ESPERAR = "espere";`,
};

export async function resolve(spec, ctx, next) {
  if (spec in STUBS) return { url: "re:" + spec, shortCircuit: true };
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
  if (url.startsWith("re:")) return { format: "module", source: STUBS[url.slice(3)], shortCircuit: true };
  return next(url, ctx);
}
