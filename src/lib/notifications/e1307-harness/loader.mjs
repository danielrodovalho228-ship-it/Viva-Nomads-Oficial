// Harness de teste (E1307): carrega o DESPACHO REAL dos proativos (src/lib/notifications/proativos-servidor.ts) no
// node --test, trocando só as bordas: "server-only", o notify (devolve globalThis.__e1307Resultado — o que o notify()
// real devolve com o interruptor do e-mail ligado ou desligado) e o limite por pessoa (sempre "ok"). O cliente admin é
// o falso que o teste passa; a escolha do lote, o silêncio, o teto e a marcação da origem entram de verdade.
import { existsSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import { dirname, resolve as pr } from "node:path";

const RAIZ = pr(dirname(fileURLToPath(import.meta.url)), "../../../..");
const STUBS = {
  "server-only": `export {};`,
  "@/lib/notifications": `export async function notify(p) { (globalThis.__e1307Notify ??= []).push(p); return globalThis.__e1307Resultado ?? { email: true, whatsapp: false }; }`,
  "@/lib/limites": `export async function situacaoLimite() { return "ok"; }`,
};

export async function resolve(spec, ctx, next) {
  if (spec in STUBS) return { url: "e1307:" + spec, shortCircuit: true };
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
  if (url.startsWith("e1307:")) return { format: "module", source: STUBS[url.slice("e1307:".length)], shortCircuit: true };
  return next(url, ctx);
}
