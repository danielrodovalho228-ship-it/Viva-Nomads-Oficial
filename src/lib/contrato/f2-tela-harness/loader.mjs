// Harness de teste (Proposta e contrato, fatia 2): renderiza o .tsx REAL das telas do contrato (telas-do-contrato.tsx)
// no node --test com renderToStaticMarkup, trocando só as bordas — a ação do servidor do lembrete, o roteador, o link e
// os componentes de UI — por dublês. As regras (telas-contrato.ts) e as frases reguladas entram de verdade.
import { readFileSync, existsSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import { dirname, resolve as pr } from "node:path";
import ts from "typescript";

const RAIZ = pr(dirname(fileURLToPath(import.meta.url)), "../../../..");
const H = `import { createElement as h } from "react";\n`;
const STUBS = {
  "server-only": `export {};`,
  "next/link": H + `export default ({ href, children, ...p }) => h("a", { href, "data-testid": p["data-testid"] }, children);`,
  "next/navigation": `export function useRouter() { return { push() {}, refresh() {}, replace() {} }; }`,
  "@/lib/data/lembrete-assinatura-actions": `export async function lembrarAssinatura() { return { ok: true }; }`,
  "@/components/dashboard/primitives": H + `export const Panel = ({ children, ...p }) => h("section", { "data-testid": p["data-testid"] }, children);`,
  "@/components/ui/button": H + `export const Button = ({ children, disabled, ...p }) => h("button", { disabled, "data-testid": p["data-testid"] }, children);`,
};

export async function resolve(spec, ctx, next) {
  if (spec in STUBS) return { url: "f2-tela:" + spec, shortCircuit: true };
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
  if (ctx.parentURL?.startsWith("f2-tela:")) return next(spec, { ...ctx, parentURL: import.meta.url });
  return next(spec, ctx);
}

export async function load(url, ctx, next) {
  if (url.startsWith("f2-tela:")) return { format: "module", source: STUBS[url.slice("f2-tela:".length)], shortCircuit: true };
  if (url.endsWith(".tsx")) {
    const src = readFileSync(fileURLToPath(url), "utf8");
    const out = ts.transpileModule(src, { compilerOptions: { jsx: ts.JsxEmit.ReactJSX, module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } });
    return { format: "module", source: out.outputText, shortCircuit: true };
  }
  return next(url, ctx);
}
