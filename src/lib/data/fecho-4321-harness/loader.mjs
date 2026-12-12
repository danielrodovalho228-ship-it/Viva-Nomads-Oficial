// Harness do fecho da Pista 3 (PR 4321, E1298): carrega o blocks-actions.ts REAL no node --test e troca só os imports
// de infraestrutura (clientes do Supabase, ical, site, erros) por dublês. A lerOcupacao fica a REAL. Os clientes vêm de
// globalThis.__E1298 (blocos, contratos). Não entra no app.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import ts from "typescript";

const ALVO = "/src/lib/data/blocks-actions.ts";
const DUBLES = {
  "@/lib/supabase/server": `export const createClient = async () => (globalThis.__E1298 ??= {}).blocos ?? null;`,
  "@/lib/supabase/admin": `export const createAdminClient = () => (globalThis.__E1298 ??= {}).contratos ?? null;`,
  "@/lib/erros-banco": `export const erroBancoPT = (e) => String(e?.message ?? e);`,
  "@/lib/calendario/ical": `export const segredoCalendario = () => "x"; export const urlExportacaoCalendario = () => "x";`,
  "@/lib/site": `export const SITE_URL = "https://exemplo.test";`,
  // E2411: a versão do link de exportação e o limite do "gerar outro link" (fora do que este fecho mede).
  "@/lib/calendario/exportacao-servidor": `export const versaoDoLinkCalendario = async () => 0;`,
  "@/lib/limites": `export const consumirLimite = async () => true; export const HORA = 3600;`,
};

export async function resolve(spec, ctx, next) {
  if (ctx.parentURL?.startsWith("file:") && fileURLToPath(ctx.parentURL).endsWith(ALVO)) {
    if (spec in DUBLES) return { url: "e1298:" + spec, shortCircuit: true };
    if (spec === "@/lib/data/ocupacao") return next(new URL("../ocupacao.ts", import.meta.url).href, ctx);
  }
  return next(spec, ctx);
}

export async function load(url, ctx, next) {
  if (url.startsWith("e1298:")) return { format: "module", source: DUBLES[url.slice(6)], shortCircuit: true };
  if (url.startsWith("file:") && fileURLToPath(url).endsWith(ALVO)) {
    const src = readFileSync(fileURLToPath(url), "utf8");
    const out = ts.transpileModule(src, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } });
    return { format: "module", source: out.outputText, shortCircuit: true };
  }
  return next(url, ctx);
}
