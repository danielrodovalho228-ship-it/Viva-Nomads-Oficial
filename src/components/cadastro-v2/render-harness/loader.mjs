// Harness de teste (E1328, etapa C): carrega os .tsx REAIS da moldura do cadastro (barra do topo, rodapé, "Para
// publicar, falta:", "Ver prévia", "Guardado há") no node --test, trocando só as bordas (next/link, ícones, a folha da
// casa e o botão) por dublês. Os ícones viram <svg data-icone="Nome"> para se contar qual aparece. Mesmo padrão dos
// outros harnesses da casa (h17-render-harness, e1294-render-harness).
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import { dirname, resolve as pr } from "node:path";
import ts from "typescript";

const RAIZ = pr(dirname(fileURLToPath(import.meta.url)), "../../../..");
const H = `import { createElement as h } from "react";\n`;
// Os ícones que algum ficheiro de src/ importa do lucide-react (cada um vira o mesmo dublê, com o nome).
const ICONES = [
  ...new Set(
    (readdirSync(pr(RAIZ, "src"), { recursive: true }))
      .filter((f) => /\.(ts|tsx)$/.test(f))
      .flatMap((f) => [...readFileSync(pr(RAIZ, "src", f), "utf8").matchAll(/import\s*(?:type\s*)?\{([^}]*)\}\s*from\s*["']lucide-react["']/g)])
      .flatMap((m) => m[1].split(",").map((x) => x.trim().split(/\s+as\s+/)[0]).filter((x) => /^[A-Z]\w*$/.test(x))),
  ),
].sort();
const STUBS = {
  "next/link": H + `export default ({ href, children, prefetch, ...p }) => h("a", { href, ...p }, children);`,
  "lucide-react": H + ICONES.map((n) => `export const ${n} = ({ className }) => h("svg", { "data-icone": "${n}", className });`).join("\n"),
  // E1472 (pilha F, ao trazer a main): o título das páginas (PageTitle → NomeDaPagina) lê o caminho por usePathname —
  // sem roteador no node, o caminho é null e o título é o de sempre (o padrão).
  "next/navigation": `export const usePathname = () => null; export const useRouter = () => ({ refresh() {}, push() {}, replace() {}, back() {} }); export const useSearchParams = () => new URLSearchParams();`,
  "next/image": H +`export default ({ src, alt, priority, fill, sizes, ...p }) => h("img", { src: typeof src === "string" ? src : "", alt, ...p });`,
  // E1328 (Passo 9, mordida da pilha): o ecrã real do preço/disponibilidade chama o servidor (a taxa da faixa) e a grade
  // do calendário do imóvel — dublês, para a disponibilidade se desenhar no node.
  "@/lib/preco-justo-actions": `export const taxaDoMeuNovoAnuncio = async () => 0.1;`,
  "@/components/property/block-calendar": H + `export const BlockCalendar = ({ propertyId }) => h("div", { "data-testid": "dublê-calendario", "data-imovel": propertyId });`,
  "@/components/precos/campo-link-airbnb": H + `export const CampoLinkAirbnb = () => null;`,
  // E1357: o Passo 2 real (etapa-fotos do assistente) desenha o envio do vídeo, que chama o Storage — dublê.
  "@/components/video-uploader": H + `export const VideoUploader = () => h("div", { "data-testid": "dublê-video-uploader" });`,
  "@/components/cadastro-v2/use-envio-fotos": `export const useEnvioFotos = () => ({ capa: () => {}, confirmar: () => {}, enviando: false, enviar: () => {}, erro: null, mover: () => {}, remover: () => {}, temOriginal: () => false, textoBotao: "Adicionar fotos", usarOriginal: () => {} });`,
  // E1436: a etapa das fotos pede ao servidor a coerência do conjunto — dublê (sem veredito, nada muda na tela).
  "@/lib/data/coerencia-actions": `export const conferirCoerenciaFotos = async () => ({ estado: "desligada" }); export const confirmarFotosDoMesmoImovel = async () => ({ ok: true });`,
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
