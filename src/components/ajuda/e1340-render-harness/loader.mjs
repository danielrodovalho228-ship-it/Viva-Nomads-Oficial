// Harness de teste (E1340, C10c/C10d — ORDEM-DUET-2020): carrega o .tsx REAL da Central de Ajuda no node --test. Troca só o
// que não roda fora do Next: ícones, next/link (vira <a>), o detetor do modo (lê globalThis.__modoApp), a sessão, as ações
// do servidor e o captcha. Para ver os links (que só aparecem com a pergunta aberta), o useState da central-ajuda.tsx —
// e só dela — começa com globalThis.__aberta quando o estado inicial é null (o da pergunta aberta). Padrão do e1345.
import { readFileSync, existsSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import { dirname, resolve as pr } from "node:path";
import ts from "typescript";

const RAIZ = pr(dirname(fileURLToPath(import.meta.url)), "../../../..");
const H = `import { createElement as h } from "react";\n`;
const ICONES = ["AlertTriangle", "ArrowLeft", "CheckCircle2", "ChevronDown", "ChevronRight", "LifeBuoy", "MessageSquare", "Search", "Send", "UserRound"];
const STUBS = {
  "lucide-react": H + ICONES.map((n) => `export const ${n} = () => h("svg", { "data-icone": "${n}" });`).join("\n"),
  "next/link": H + `export default function Link({ href, children, prefetch, ...r }) { return h("a", { href: String(href), ...r }, children); }`,
  "@/lib/use-native": `export const useModoApp = () => globalThis.__modoApp ?? null;\nexport const useIsNative = () => globalThis.__modoApp === true;`,
  "@/lib/store": `export const useAuthStore = (sel) => sel({ user: null });`,
  "@/components/seguranca/captcha": `export const useCaptcha = () => ({ ligado: false, token: null, reset: () => {}, widget: null });`,
  "@/lib/data/atendimento-actions": [
    "abrirChamado", "chamadoDeOutraConta", "meuChamado", "meusChamados", "marcarResolvido", "meusContratosAtivos",
    "pedirPessoa", "pedirPessoaPorLink", "responderMeuChamado",
  ].map((n) => `export const ${n} = async () => null;`).join("\n"),
  "react-aberta": `import * as R from "react";\nexport * from "react";\nexport default R.default ?? R;\n` +
    `export function useState(i) { return R.useState(i === null && globalThis.__aberta ? globalThis.__aberta : i); }`,
};

export async function resolve(spec, ctx, next) {
  if (spec === "react" && ctx.parentURL?.endsWith("/central-ajuda.tsx")) return { url: "harness:react-aberta", shortCircuit: true };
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
