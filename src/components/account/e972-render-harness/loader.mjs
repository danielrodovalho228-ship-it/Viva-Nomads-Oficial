// Harness de teste (E972, ORDEM-DUET-2169): carrega o casca-conta.tsx REAL no node --test. Dublês só do que precisa do
// Next ou do navegador: o Link vira <a>, os ícones viram <svg>, e os botões de voltar (useRouter) viram um <a> simples.
import { readFileSync, existsSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import { dirname, resolve as pr } from "node:path";
import ts from "typescript";

const RAIZ = pr(dirname(fileURLToPath(import.meta.url)), "../../../..");
const H = `import { createElement as h } from "react";\n`;
const ICONE = `(p) => h("svg", { className: p.className, "aria-hidden": p["aria-hidden"] })`;
const STUBS = {
  "next/link": H + `export default function Link({ href, children, ...r }) { return h("a", { href, ...r }, children); }`,
  "lucide-react": H + ["UserRound", "Star", "Users", "FileText", "Shield", "ShieldCheck", "Bell", "CreditCard", "CircleHelp"].map((n) => `export const ${n} = ${ICONE};`).join("\n"),
  "@/components/ui/voltar-celular": H + `export function VoltarCelular(p) { return h("a", { href: p.padrao, className: p.className }, p.rotulo); }`,
  "@/components/ui/voltar-lista": H + `export function VoltarLista(p) { return h("a", { href: p.href }, p.rotulo); }`,
  // Minha conta F1: o cartão de quem é lê no servidor (Server Action); no 1º quadro ele não pinta nada (estado vazio).
  "./topo-minha-conta": `export function TopoMinhaConta() { return null; }`,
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
