// Harness de teste (E1294): carrega os .tsx REAIS dos atalhos da home, da barra do celular, do calendário e da folha de
// visita no node --test, trocando só as bordas (Next, ícones, store, ações de servidor) por dublês. Não entra no app.
import { readFileSync, existsSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import { dirname, resolve as pr } from "node:path";
import ts from "typescript";

const RAIZ = pr(dirname(fileURLToPath(import.meta.url)), "../../../..");
const H = `import { createElement as h } from "react";\n`;
const ICONES = ["BedDouble", "CarFront", "Laptop", "MapPin", "PawPrint", "Wallet", "Check", "CalendarDays", "Loader2", "CircleAlert", "Video", "CalendarCheck", "X", "ChevronDown"]; // E1454 fatia 2: "ChevronDown" (seta do AbreFecha no calendário).
const STUBS = {
  "next/link": H + `export default ({ href, children, prefetch, ...p }) => h("a", { href, ...p }, children);`,
  "next/image": H + `export default ({ alt }) => h("img", { alt });`,
  "next/navigation": `export const useRouter = () => ({ refresh() {}, push() {} });`,
  "lucide-react": ICONES.map((n) => `export const ${n} = () => null;`).join("\n"),
  "@/lib/store": `export const useAuthStore = (sel) => sel({ user: null });`,
  "@/lib/use-client-state": `export const useHoje = () => "2026-12-03";`,
  "@/lib/data/reservas-actions": `export const solicitarReserva = async () => ({ ok: true });`,
  "@/lib/data/blocks-actions": `export const getDatasIndisponiveis = async () => [];`,
  "@/lib/data/visitas-video-actions": `export const pedirVisita = async () => ({ ok: true });`,
  "@/components/ui/campo-data": `export const CampoDataHora = () => null;`,
  "@/components/ui/icon-button": `export const IconButton = () => null;`,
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
