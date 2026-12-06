// Harness de teste (4420 delta 2): carrega o .tsx REAL da caixa do total no node --test, trocando só os ícones por
// dublês. Não entra no app.
import { readFileSync, existsSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import { dirname, resolve as pr } from "node:path";
import ts from "typescript";

const RAIZ = pr(dirname(fileURLToPath(import.meta.url)), "../../../..");
const STUBS = {
  "lucide-react": ["FileText", "MapPinned", "Info", "X", "Check"].map((n) => `export const ${n} = () => null;`).join("\n"),
  // 4420 delta 3: a barra do celular usa o roteador e o Link do Next; no teste, dublês mínimos (o texto desenhado é o real).
  "next/navigation": "export const useRouter = () => ({ push() {}, refresh() {}, prefetch() {}, replace() {} });",
  "next/link": 'import { createElement } from "react"; export default function Link({ href, prefetch, ...r }) { return createElement("a", { href: String(href), ...r }); }',
};

export async function resolve(spec, ctx, next) {
  if (spec in STUBS) return { url: "harness:" + spec, shortCircuit: true };
  // Os dublês importam "react": resolve-se a partir da raiz do projeto.
  if (ctx.parentURL?.startsWith("harness:")) return next(spec, { ...ctx, parentURL: pathToFileURL(pr(RAIZ, "package.json")).href });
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
  if (url.startsWith("harness:")) return { format: "module", source: STUBS[url.slice(8)], shortCircuit: true };
  if (url.endsWith(".tsx")) {
    const src = readFileSync(fileURLToPath(url), "utf8");
    const out = ts.transpileModule(src, { compilerOptions: { jsx: ts.JsxEmit.ReactJSX, module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } });
    return { format: "module", source: out.outputText, shortCircuit: true };
  }
  return next(url, ctx);
}
