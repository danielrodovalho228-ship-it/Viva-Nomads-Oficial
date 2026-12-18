// Harness de teste (pedido pendurado na página inicial): carrega o rodapé REAL (footer.tsx) no node --test. Dublês só do
// que precisa do Next ou do navegador: o Link vira <a> e mostra o que recebeu em `prefetch` (data-prefetch), para a prova
// ler se o link pré-carrega; o Logo e o "Entrar" do rodapé (estado do navegador) viram marcas simples.
import { readFileSync, existsSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import { dirname, resolve as pr } from "node:path";
import ts from "typescript";

const RAIZ = pr(dirname(fileURLToPath(import.meta.url)), "../../../..");
const H = `import { createElement as h } from "react";\n`;
const STUBS = {
  "next/link": H + `export default function Link({ href, children, prefetch, ...r }) { return h("a", { href, "data-prefetch": String(prefetch), ...r }, children); }`,
  "@/components/ui/logo": H + `export function Logo() { return h("span", { "data-logo": "" }); }`,
  "@/components/layout/entrar-no-rodape": H + `export function EntrarNoRodape() { return null; }`,
};

export async function resolve(spec, ctx, next) {
  if (spec in STUBS) return { url: "harness:" + spec, shortCircuit: true };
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
  if (ctx.parentURL?.startsWith("harness:")) return next(spec, { ...ctx, parentURL: import.meta.url });
  return next(spec, ctx);
}

export async function load(url, ctx, next) {
  if (url.startsWith("harness:")) return { format: "module", source: STUBS[url.slice(8)], shortCircuit: true };
  if (url.endsWith(".tsx")) {
    const src = readFileSync(fileURLToPath(url), "utf8");
    const out = ts.transpileModule(src, { compilerOptions: { jsx: ts.JsxEmit.ReactJSX, module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } });
    return { format: "module", source: out.outputText, shortCircuit: true };
  }
  return next(url, ctx);
}
