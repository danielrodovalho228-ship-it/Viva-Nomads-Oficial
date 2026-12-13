// Harness de teste (Pista 3, mordida do #4611): carrega o meus-imoveis-numeros.ts REAL no node --test e troca só as bordas:
// o cliente de serviço (o banco falso em globalThis.__e4611.admin) e a leitura do nível (globalThis.__e4611.nivel(id),
// que pode lançar). Só os testes o registram.
import { existsSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import { dirname, resolve as pr } from "node:path";

const RAIZ = pr(dirname(fileURLToPath(import.meta.url)), "../../../..");
const STUBS = {
  "server-only": `export {};`,
  "@/lib/supabase/admin": `export function createAdminClient() { return globalThis.__e4611?.admin ?? null; }`,
  "@/lib/niveis/servidor": `export async function entradaDoNivel(_a, id) { return globalThis.__e4611.nivel(id); }`,
  "@/lib/niveis/exibicao": `export function nivelAgoraEFalta(e) { return e; }`,
};

export async function resolve(spec, ctx, next) {
  if (spec in STUBS) return { url: "e4611:" + spec, shortCircuit: true };
  const tentar = (base) => {
    for (const ext of ["", ".ts", ".tsx"]) if (existsSync(base + ext) && /\.\w+$/.test(base + ext)) return pathToFileURL(base + ext).href;
    return null;
  };
  if (spec.startsWith("@/")) {
    const url = tentar(pr(RAIZ, "src", spec.slice(2))) ?? tentar(pr(RAIZ, "src", spec.slice(2), "index"));
    if (url) return { url, shortCircuit: true };
  }
  return next(spec, ctx);
}

export async function load(url, ctx, next) {
  if (url.startsWith("e4611:")) return { format: "module", source: STUBS[url.slice("e4611:".length)], shortCircuit: true };
  return next(url, ctx);
}
