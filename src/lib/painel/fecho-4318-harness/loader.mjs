// Harness do fecho da Pista 3 (PR 4318, E1166): carrega a VisaoGeral REAL (visao-geral-client.tsx) no node --test e
// troca cada import dela (menos "react") por um dublê gerado a partir dos nomes que ela importa. Os componentes viram
// funções marcadas (globalThis.__E1166_COMP[nome]); os ganchos lêem globalThis.__E1166 (demo, mode). Não entra no app.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import ts from "typescript";

const ALVO = "/src/app/(dashboard)/dashboard/visao-geral-client.tsx";
const nomesDe = new Map();

function importsDoAlvo(src) {
  const out = new Map();
  for (const m of src.matchAll(/import\s+(type\s+)?([\s\S]*?)\s+from\s+"([^"]+)";/g)) {
    if (m[1] || m[3] === "react") continue;
    const corpo = m[2];
    const nomes = { padrao: null, nomeados: [] };
    const chaves = corpo.match(/\{([\s\S]*)\}/);
    if (chaves) for (const n of chaves[1].split(",").map((s) => s.trim()).filter(Boolean)) if (!n.startsWith("type ")) nomes.nomeados.push(n.split(/\s+as\s+/)[0]);
    const padrao = corpo.replace(/\{[\s\S]*\}/, "").replace(",", "").trim();
    if (padrao) nomes.padrao = padrao;
    const ja = out.get(m[3]);
    if (ja) { ja.nomeados.push(...nomes.nomeados); ja.padrao ??= nomes.padrao; } else out.set(m[3], nomes);
  }
  return out;
}

function fonteDoDuble(spec, { padrao, nomeados }) {
  const linhas = [`const G = (globalThis.__E1166 ??= {}); const C = (globalThis.__E1166_COMP ??= {});`];
  const comp = (n) => `(C[${JSON.stringify(n)}] ??= Object.assign(function ${n.replace(/\W/g, "_")}() { return null; }, { marcador: ${JSON.stringify(n)} }))`;
  const val = (n) => {
    if (n === "useDashDemo") return `() => !!G.demo`;
    if (n === "useViewMode") return `() => ({ mode: G.mode ?? "owner" })`;
    if (n === "useDisplayUser") return `() => ({ name: "Teste" })`;
    if (/^use[A-Z]/.test(n)) return `() => ({})`;
    if (/^[A-Z][a-z]/.test(n)) return comp(n);
    if (/^[A-Z0-9_]+$/.test(n)) return `{}`;
    return `(..._a) => []`;
  };
  for (const n of nomeados) linhas.push(`export const ${n} = ${val(n)};`);
  if (padrao) linhas.push(`export default ${comp(padrao)};`);
  return linhas.join("\n");
}

export async function resolve(spec, ctx, next) {
  if (ctx.parentURL && fileURLToPath(ctx.parentURL).endsWith(ALVO) && nomesDe.has(spec)) return { url: "e1166:" + spec, shortCircuit: true };
  if (spec.startsWith("@/") && spec.endsWith("visao-geral-client")) {
    return next(new URL("../../../app/(dashboard)/dashboard/visao-geral-client.tsx", import.meta.url).href, ctx);
  }
  return next(spec, ctx);
}

export async function load(url, ctx, next) {
  if (url.startsWith("e1166:")) {
    const spec = url.slice(6);
    return { format: "module", source: fonteDoDuble(spec, nomesDe.get(spec)), shortCircuit: true };
  }
  if (url.startsWith("file:") && fileURLToPath(url).endsWith(ALVO)) {
    const src = readFileSync(fileURLToPath(url), "utf8");
    for (const [k, v] of importsDoAlvo(src)) nomesDe.set(k, v);
    const out = ts.transpileModule(src, { compilerOptions: { jsx: ts.JsxEmit.ReactJSX, module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } });
    return { format: "module", source: out.outputText, shortCircuit: true };
  }
  return next(url, ctx);
}
