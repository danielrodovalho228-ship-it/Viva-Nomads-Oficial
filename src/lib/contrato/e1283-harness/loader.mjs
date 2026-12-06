// Harness de teste (E1283, a rotina do contrato que ninguém assinou): carrega o módulo REAL
// src/lib/contrato/contrato-morto-servidor.ts no node --test, trocando só as bordas: "server-only" e o aviso
// (notify grava em globalThis.__e1283Avisos e devolve globalThis.__e1283Entrega, por omissão { email: true }).
// As regras, a leitura da hora de entrada (horasDeEntrada) e a âncora entram de verdade.
import { existsSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import { dirname, resolve as pr } from "node:path";

const RAIZ = pr(dirname(fileURLToPath(import.meta.url)), "../../../..");
const STUBS = {
  "server-only": `export {};`,
  "@/lib/notifications": `export async function notify(p) {
    (globalThis.__e1283Avisos ??= []).push(p);
    return globalThis.__e1283Entrega === undefined ? { email: true } : globalThis.__e1283Entrega;
  }`,
};

export async function resolve(spec, ctx, next) {
  if (spec in STUBS) return { url: "e1283:" + spec, shortCircuit: true };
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
  if (url.startsWith("e1283:")) return { format: "module", source: STUBS[url.slice("e1283:".length)], shortCircuit: true };
  return next(url, ctx);
}
