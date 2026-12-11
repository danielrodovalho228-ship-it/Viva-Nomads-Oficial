// Harness de teste (E1415): carrega o AVISO REAL do pedido de moradia (src/lib/data/pedidos-compat.ts) no node --test,
// trocando só as bordas: "server-only", o cliente admin (o falso em globalThis.__e1415Admin), o notify e a fila dos
// proativos (registam o que receberam) e a chave do SMS (desligada). A porta do aviso (avisosDoPedido), a leitura do
// total do cartão e dos donos desligados, a confirmação do morador e a gravação em pedido_avisos entram de verdade.
import { existsSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import { dirname, resolve as pr } from "node:path";

const RAIZ = pr(dirname(fileURLToPath(import.meta.url)), "../../../..");
const STUBS = {
  "server-only": `export {};`,
  "@/lib/supabase/admin": `export function createAdminClient() { return globalThis.__e1415Admin ?? null; }`,
  "@/lib/notifications": `export async function notify(p) { (globalThis.__e1415Notify ??= []).push(p); return { email: false, whatsapp: false }; }`,
  "@/lib/notifications/proativos-servidor": `
    export async function enfileirarProativo(_a, p) { (globalThis.__e1415Fila ??= []).push(p); return true; }
    export async function despacharProativos() { return "vazio"; }
    export async function despacharTodosProativos() { return { pessoas: 0, enviados: 0 }; }`,
  "@/lib/data/chave-sms": `export async function lerChaveSms() { return { ligada: false, ligadaEm: null }; }`,
};

export async function resolve(spec, ctx, next) {
  if (spec in STUBS) return { url: "e1415:" + spec, shortCircuit: true };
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
  if (url.startsWith("e1415:")) return { format: "module", source: STUBS[url.slice("e1415:".length)], shortCircuit: true };
  return next(url, ctx);
}
