// Harness de teste (E1291): carrega a página REAL de /parceiros/avaliadores e a leitura REAL da tabela de preços
// (tabelaPublicaDePrecos, em src/lib/vistoria/servidor.ts) no node --test, trocando só as bordas por dublês: o cliente
// admin vira um banco falso (linhas escolhidas pelo teste, tabela vazia ou leitura a falhar), e Next/ícones viram
// marcações simples. Não entra no app.
import { readFileSync, existsSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import { dirname, resolve as pr } from "node:path";
import ts from "typescript";

const RAIZ = pr(dirname(fileURLToPath(import.meta.url)), "../../../..");
const H = `import { createElement as h } from "react";\n`;
const ICONES = ["ArrowRight", "Check", "ImageOff", "ShieldCheck"];
const STUBS = {
  "next/link": H + `export default ({ href, children, prefetch, ...p }) => h("a", { href, ...p }, children);`,
  "next/image": H + `export default ({ src, alt, fill, priority, placeholder, blurDataURL, sizes, ...p }) => h("img", { src, alt, ...p });`,
  "lucide-react": ICONES.map((n) => `export const ${n} = () => null;`).join("\n"),
  // A leitura da tabela vive em servidor.ts, que puxa os avisos (cookies/cabeçalhos do Next) só por import.
  "next/headers": `export const cookies = async () => ({ get() {}, getAll: () => [], set() {} }); export const headers = async () => new Map();`,
  "next/navigation": `export const notFound = () => { throw new Error("notFound"); }; export const redirect = () => { throw new Error("redirect"); };`,
  "next/cache": `export const revalidatePath = () => {}; export const revalidateTag = () => {}; export const unstable_noStore = () => {};`,
  "server-only": ``,
  // O banco falso: o teste põe em globalThis.__E1291_BANCO { linhas } ou { erro }; sem ele, não há cliente admin.
  // A6: a página lê também as fontes da vitrine (vitrine-servidor.ts), que importam o nome do bucket das fotos.
  "@/lib/supabase/admin": `export const AVATARS_BUCKET = "avatars"; export const AVATAR_SIGNED_TTL = 1800;
  export function createAdminClient() {
    const b = globalThis.__E1291_BANCO;
    if (!b) return null;
    // Fecho da Pista 3 (PR 4316, Q13): o limite de linhas é respeitado, como no banco real — uma leitura que corte a
    // tabela deixa de passar despercebida no render.
    const resposta = b.erro ? { data: null, error: { message: b.erro } } : { data: b.linhas, error: null };
    const consulta = { select: (cols) => { b.colunas = cols; return consulta; }, limit: (n) => { b.limite = n; return Promise.resolve(b.erro ? resposta : { data: (b.linhas ?? []).slice(0, n), error: null }); }, then: (ok, ko) => Promise.resolve(resposta).then(ok, ko) };
    return { from: (tabela) => { b.tabela = tabela; return consulta; } };
  }`,
};

export async function resolve(spec, ctx, next) {
  if (spec in STUBS) return { url: "harness:" + spec, shortCircuit: true };
  const tentar = (base) => {
    for (const ext of ["", ".ts", ".tsx", "/index.ts", "/index.tsx"]) if (existsSync(base + ext) && /\.\w+$/.test(base + ext)) return pathToFileURL(base + ext).href;
    return null;
  };
  if (spec.startsWith("@/")) {
    const url = tentar(pr(RAIZ, "src", spec.slice(2)));
    if (url) return { url, shortCircuit: true };
  }
  if ((spec.startsWith("./") || spec.startsWith("../")) && ctx.parentURL?.startsWith("file:") && !/\.(ts|tsx|mjs|js|json)$/.test(spec)) {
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
