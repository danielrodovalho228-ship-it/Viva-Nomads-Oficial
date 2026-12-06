// Fecho da Pista 3 (PR 4310): carrega a ROTA REAL do cron do atendimento (src/app/api/cron/atendimento/route.ts) no
// node --test, trocando só as bordas por dublês: o cliente de serviço (globalThis.__f4310Admin, o banco falso) e os
// módulos com efeito fora do banco (avisos, push, agentes), todos sem efeito.
import { existsSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import { dirname, resolve as pr } from "node:path";
const RAIZ = pr(dirname(fileURLToPath(import.meta.url)), "../../../..");
const STUBS = {
  "server-only": `export {};`,
  "next/server": `export class NextResponse { constructor(b, i) { this.body = b; this.status = i?.status ?? 200; } static json(b, i) { return new NextResponse(b, i); } } export function after() {}`,
  "@/lib/supabase/admin": `export function createAdminClient() { return globalThis.__f4310Admin ?? null; }`,
  "@/lib/agentes/servidor": `export function depsEncaminhamento() { return {}; }`,
  "@/lib/agentes/motor": `export async function dispararEncaminhamentos() { return 0; }`,
  "@/lib/agentes/avisos-daniel-servidor": `export async function rodarAvisosDaniel() { return null; }`,
  "@/lib/atendimento/servidor": `export async function avisarEquipe() {}`,
  "@/lib/notifications": `export async function notify() {}`,
  "@/lib/notifications/push-servidor": `export async function enviarPushAdiados() { return 0; }`,
  "@/lib/notifications/alertas-operacionais": `export async function verificarCopiaNoturna() { return null; }`,
  "@/lib/notifications/diagnostico-push": `export async function corteRetencaoPushEnvios() { return 0; }`,
};
export async function resolve(spec, ctx, next) {
  if (spec in STUBS) return { url: "f4310:" + spec, shortCircuit: true };
  const tentar = (base) => {
    for (const ext of ["", ".ts", ".tsx", "/index.ts"]) if (existsSync(base + ext) && /\.\w+$/.test(base + ext)) return pathToFileURL(base + ext).href;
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
  return next(spec, ctx);
}
export async function load(url, ctx, next) {
  if (url.startsWith("f4310:")) return { format: "module", source: STUBS[url.slice("f4310:".length)], shortCircuit: true };
  return next(url, ctx);
}
