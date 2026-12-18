// Harness de teste do Link da casa (#4867, mordida da Pista 3): carrega o src/components/ui/link.tsx REAL no node --test
// e troca só a borda, o next/link, por um dublê que guarda as props que recebe (globalThis.__linkCapturas), para se ler
// o `prefetch` que o Link entrega ao Next. Dois modos:
//  • normal: o React verdadeiro (renderToStaticMarkup) — a 1.ª pintura, dentro e fora do painel;
//  • "?ganchos" no import do link.tsx: o "react" desse módulo passa a ganchos de teste (useState/useContext/createContext)
//    com o mesmo contrato do React — o estado persiste entre pinturas da mesma montagem e o setter pede nova pintura —,
//    para se disparar o toque, o rato e o foco e ver a pintura seguinte (sem DOM no node).
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import ts from "typescript";

const NEXT_LINK = `import { createElement as h } from "react";
export default function NextLinkDuble(p) {
  (globalThis.__linkCapturas ??= []).push(p);
  return h("a", { href: typeof p.href === "string" ? p.href : "" }, p.children);
}`;

const GANCHOS = `
const g = () => globalThis.__ganchos;
export function createContext(padrao) {
  const ctx = { padrao };
  ctx.Provider = ctx;
  return ctx;
}
export function useContext(ctx) {
  const v = g().contextos;
  return v && v.has(ctx) ? v.get(ctx) : ctx.padrao;
}
export function useState(inicial) {
  const m = g().montagem;
  const i = m.indice++;
  if (!(i in m.estado)) m.estado[i] = typeof inicial === "function" ? inicial() : inicial;
  return [m.estado[i], (novo) => { m.estado[i] = typeof novo === "function" ? novo(m.estado[i]) : novo; m.pinturasPedidas++; }];
}
`;

const ehLink = (url) => typeof url === "string" && url.startsWith("file:") && fileURLToPath(url.split("?")[0]).endsWith("/src/components/ui/link.tsx");

export async function resolve(spec, ctx, next) {
  if (spec === "next/link" && ehLink(ctx.parentURL)) return { url: "linkharness:next-link", shortCircuit: true };
  if (spec === "react" && ehLink(ctx.parentURL) && ctx.parentURL.includes("?ganchos")) return { url: "linkharness:ganchos", shortCircuit: true };
  if (ctx.parentURL?.startsWith("linkharness:")) return next(spec, { ...ctx, parentURL: import.meta.url });
  return next(spec, ctx);
}

export async function load(url, ctx, next) {
  if (url === "linkharness:next-link") return { format: "module", source: NEXT_LINK, shortCircuit: true };
  if (url === "linkharness:ganchos") return { format: "module", source: GANCHOS, shortCircuit: true };
  if (url.split("?")[0].endsWith(".tsx")) {
    const src = readFileSync(fileURLToPath(url.split("?")[0]), "utf8");
    const out = ts.transpileModule(src, { compilerOptions: { jsx: ts.JsxEmit.ReactJSX, module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } });
    return { format: "module", source: out.outputText, shortCircuit: true };
  }
  return next(url, ctx);
}
