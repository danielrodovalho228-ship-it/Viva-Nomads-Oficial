// Harness de teste (E1358): carrega o PropertyCard REAL no node --test, trocando só as bordas (Next, ícones, store, favorito) por dublês.
import { readFileSync, existsSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import { dirname, resolve as pr } from "node:path";
import ts from "typescript";

const RAIZ = pr(dirname(fileURLToPath(import.meta.url)), "../../..");
const H = `import { createElement as h } from "react";\n`;
const ICONES = ["ImageOff", "ImageIcon", "Star", "ChevronLeft", "ChevronRight", "BadgeCheck", "Handshake", "Heart", "Scale", "BedDouble", "CarFront", "Laptop", "MapPin", "Wallet", "Check", "CalendarDays", "Loader2", "CircleAlert", "Video", "CalendarCheck", "X"];
const ICONES_VISTOS = ["Map", "House", "ReceiptText", "Wifi", "Moon", "Car", "WashingMachine", "PawPrint"];
const STUBS = {
  "next/link": H + `export default ({ href, children, prefetch, ...p }) => h("a", { href, ...p }, children);`,
  "next/image": H + `export default ({ alt, src, sizes, priority, fetchPriority, loading }) => h("img", { alt, src: String(src), sizes, "data-priority": priority || fetchPriority === "high" ? "1" : undefined, loading });`,
  "next/navigation": `export const useRouter = () => ({ refresh() {}, push() {} });`,
  // Pista 3 (conformidade com o mockup): os ícones novos do cartão desenham-se com o nome, para a trava os ver.
  "lucide-react": H + ICONES.map((n) => `export const ${n} = () => null;`).join("\n") + "\n" + ICONES_VISTOS.map((n) => `export const ${n} = (p) => h("svg", { "data-icone": "${n}", "aria-hidden": p["aria-hidden"] });`).join("\n"),
  "@/lib/store": `export const useAuthStore = (sel) => sel({ user: null });`,
  "@/lib/use-client-state": `export const useHoje = () => "2026-12-03";`,
  "@/lib/data/reservas-actions": `export const solicitarReserva = async () => ({ ok: true });`,
  "@/lib/data/blocks-actions": `export const getDatasIndisponiveis = async () => [];`,
  "@/lib/data/visitas-video-actions": `export const pedirVisita = async () => ({ ok: true });`,
  "@/components/ui/campo-data": `export const CampoDataHora = () => null;`,
  "@/components/ui/icon-button": `export const IconButton = () => null;`,
  "@/components/favorite-button": H + `export const FavoriteButton = ({ propertyId }) => h("button", { "data-testid": "favorito", "data-id": propertyId });`,
  "@/components/property/marca-imovel": `export const MarcaImovel = () => null;`,
  "@/components/ui/icone-preco-justo": `export const IconePrecoJusto = () => null;`,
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
