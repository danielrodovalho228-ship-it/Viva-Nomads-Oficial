// Harness de teste (E1368, portas internas): carrega os .tsx REAIS (Serviços, ajuda com a mudança, guia de fotos) no
// node --test. Dublês só do que precisa do Next ou do navegador: o Link vira <a>, a Image vira <img>, os ícones viram
// <svg> e o botão do pedido automático (ação de servidor) vira um <button> simples.
import { readFileSync, existsSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import { dirname, resolve as pr } from "node:path";
import ts from "typescript";

const RAIZ = pr(dirname(fileURLToPath(import.meta.url)), "../../../..");
const H = `import { createElement as h } from "react";\n`;
const ICONE = `(p) => h("svg", { className: p.className, "aria-hidden": p["aria-hidden"] })`;
const ICONES = ["Wrench", "Check", "ImageIcon", "X", "ArrowUpRight", "HardHat"];
const STUBS = {
  "next/link": H + `export default function Link({ href, children, prefetch, ...r }) { return h("a", { href, ...r }, children); }`,
  "next/image": H + `export default function Image({ src, alt, fill, placeholder, blurDataURL, priority, sizes, ...r }) { return h("img", { src: typeof src === "string" ? src : src.src, alt, ...r }); }`,
  "lucide-react": H + ICONES.map((n) => `export const ${n} = ${ICONE};`).join("\n"),
  // E1472: o PageTitle lê o nome da ferramenta pelo caminho (usePathname); fora do roteador, sem caminho (o padrão).
  "next/navigation": `export function usePathname() { return null; }`,
  "@/components/automacao/botao-pedido-automatico": H + `export function BotaoPedidoAutomatico(p) { return h("button", { type: "button" }, p.acao); }`,
};

export async function resolve(spec, ctx, next) {
  const chave = spec === "./botao-pedido-automatico" ? "@/components/automacao/botao-pedido-automatico" : spec;
  if (chave in STUBS) return { url: "harness:" + chave, shortCircuit: true };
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
