// Harness de teste (E1161): carrega o notify() REAL (src/lib/notifications/index.ts) e os chamadores reais no
// node --test, trocando só as bordas que saem da máquina:
//  - "server-only";
//  - o cliente admin (createAdminClient devolve globalThis.__e1161Admin — o banco falso do teste, em memória);
//  - o envio do e-mail (./email: grava cada envio em globalThis.__e1161Emails);
//  - o WhatsApp (./whatsapp) e o push (./push-servidor: grava cada push em globalThis.__e1161Push).
// O sino (avisos-servidor.ts), a matriz, a regra do push e a montagem do e-mail entram de verdade.
import { existsSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import { dirname, resolve as pr } from "node:path";

const RAIZ = pr(dirname(fileURLToPath(import.meta.url)), "../../../..");
const NOTIF = pr(RAIZ, "src/lib/notifications");

const STUBS = {
  "server-only": `export {};`,
  admin: `export function createAdminClient() { return globalThis.__e1161Admin ?? null; }`,
  email: `export function isEmailConfigured() { return true; }
export async function sendEmail(p) { (globalThis.__e1161Emails ??= []).push(p); return { demo: false }; }`,
  whatsapp: `export function isWhatsappConfigured() { return false; }
export async function sendWhatsapp() { return { ok: false, demo: true }; }`,
  push: `export async function processarPush(p) { (globalThis.__e1161Push ??= []).push(p); return { sent: 1 }; }`,
};

/** Os ficheiros reais trocados pelos falsos (pelo caminho absoluto, venham de "@/..." ou de "./..."). */
const TROCAS = new Map([
  [pr(RAIZ, "src/lib/supabase/admin.ts"), "admin"],
  [pr(NOTIF, "email.ts"), "email"],
  [pr(NOTIF, "whatsapp.ts"), "whatsapp"],
  [pr(NOTIF, "push-servidor.ts"), "push"],
]);

function tentar(base) {
  for (const ext of ["", ".ts", ".tsx", "/index.ts"]) {
    const f = base + ext;
    if (existsSync(f) && /\.\w+$/.test(f)) return f;
  }
  return null;
}

export async function resolve(spec, ctx, next) {
  if (spec === "server-only") return { url: "e1161:server-only", shortCircuit: true };
  let arquivo = null;
  if (spec.startsWith("@/")) arquivo = tentar(pr(RAIZ, "src", spec.slice(2)));
  else if ((spec.startsWith("./") || spec.startsWith("../")) && ctx.parentURL?.startsWith("file:")) arquivo = tentar(pr(dirname(fileURLToPath(ctx.parentURL)), spec));
  if (arquivo) {
    const troca = TROCAS.get(arquivo);
    if (troca) return { url: "e1161:" + troca, shortCircuit: true };
    return { url: pathToFileURL(arquivo).href, shortCircuit: true };
  }
  return next(spec, ctx);
}

export async function load(url, ctx, next) {
  if (url.startsWith("e1161:")) return { format: "module", source: STUBS[url.slice("e1161:".length)], shortCircuit: true };
  return next(url, ctx);
}
