// Harness de teste (E1425, fatia 1 — o cartão do dinheiro): carrega o leitor REAL (src/lib/data/dinheiro-dono.ts) e o
// cartão REAL (src/components/painel/cartao-dinheiro.tsx) no node --test, trocando só as bordas: "server-only", os
// clientes Supabase (globalThis.__e1425Sessao / __e1425Admin, bancos falsos do teste), o next/link e os ícones.
import { readFileSync, existsSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import { dirname, resolve as pr } from "node:path";
import ts from "typescript";

const RAIZ = pr(dirname(fileURLToPath(import.meta.url)), "../../../..");
const H = `import { createElement as h } from "react";\n`;
const STUBS = {
  "server-only": `export {};`,
  "@/lib/supabase/server": `export async function createClient() { return globalThis.__e1425Sessao ?? null; }`,
  "@/lib/supabase/admin": `export function createAdminClient() { return globalThis.__e1425Admin ?? null; }`,
  "@/components/brand-image": H + `export const BrandImage = ({ src, alt, className }) => h("img", { src, alt, className });`,
  "next/link": H + `export default ({ href, children, prefetch, ...p }) => h("a", { href, ...p }, children);`,
  "lucide-react": `export const Wallet = () => null; export const ArrowRight = () => null; export const CalendarDays = () => null; export const ChevronRight = () => null; export const Plus = () => null;`,
};

export async function resolve(spec, ctx, next) {
  if (spec in STUBS) return { url: "e1425:" + spec, shortCircuit: true };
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
  if (ctx.parentURL?.startsWith("e1425:")) return next(spec, { ...ctx, parentURL: import.meta.url });
  return next(spec, ctx);
}

export async function load(url, ctx, next) {
  if (url.startsWith("e1425:")) return { format: "module", source: STUBS[url.slice("e1425:".length)], shortCircuit: true };
  if (url.endsWith(".tsx")) {
    const src = readFileSync(fileURLToPath(url), "utf8");
    const out = ts.transpileModule(src, { compilerOptions: { jsx: ts.JsxEmit.ReactJSX, module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } });
    return { format: "module", source: out.outputText, shortCircuit: true };
  }
  return next(url, ctx);
}
