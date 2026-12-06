// Harness de teste (E1328, etapa C): carrega os .tsx REAIS da moldura do cadastro (barra do topo, rodapé, "Para
// publicar, falta:", "Ver prévia", "Guardado há") no node --test, trocando só as bordas (next/link, ícones, a folha da
// casa e o botão) por dublês. Os ícones viram <svg data-icone="Nome"> para se contar qual aparece. Mesmo padrão dos
// outros harnesses da casa (h17-render-harness, e1294-render-harness).
import { readFileSync, existsSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import { dirname, resolve as pr } from "node:path";
import ts from "typescript";

const RAIZ = pr(dirname(fileURLToPath(import.meta.url)), "../../../..");
const H = `import { createElement as h } from "react";\n`;
const ICONES = ["ArrowLeft", "ArrowRight", "Check", "ChevronDown", "ChevronLeft", "ChevronRight", "CircleAlert", "Eye", "ImageIcon", "MapPin", "Minus", "Plus", "Sparkles", "X"];
const STUBS = {
  "next/link": H + `export default ({ href, children, prefetch, ...p }) => h("a", { href, ...p }, children);`,
  "lucide-react": H + ICONES.map((n) => `export const ${n} = ({ className }) => h("svg", { "data-icone": "${n}", className });`).join("\n"),
  "next/image": H + `export default ({ src, alt, priority, fill, sizes, ...p }) => h("img", { src: typeof src === "string" ? src : "", alt, ...p });`,
  "@/components/ui/bottom-sheet": H + `export const BottomSheet = ({ open, title, testId, children }) => (open ? h("div", { "data-testid": testId, "data-titulo": title }, children) : null);`,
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
  if (spec.startsWith(".") && ctx.parentURL?.startsWith("file:") && !/\.\w+$/.test(spec)) {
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
