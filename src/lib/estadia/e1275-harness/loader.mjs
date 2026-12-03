// Harness de teste (E1275, a função única de encerramento): carrega as ações REAIS da jornada de teste
// (src/lib/data/jornada-teste-actions.ts) e a função única de encerramento no node --test, trocando só as bordas por
// dublês (as guardas de QA correm de verdade sobre o banco falso — ORDEM-DUET 1634): o cliente da sessão (globalThis.__e1275Sessao: o utilizador), o de serviço (globalThis.__e1275Admin, o banco
// falso), a guarda de admin com AAL2 (sempre admin), o registo de moderação, o plano do dono, e as consequências com efeito fora do banco
// falso — o registo de documentos (grava em __e1275Docs), o fecho da conferência, a automação dos parceiros e as
// mensagens programadas (gravam em __e1275Efeitos).
import { existsSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import { dirname, resolve as pr } from "node:path";

const RAIZ = pr(dirname(fileURLToPath(import.meta.url)), "../../../..");
const STUBS = {
  "server-only": `export {};`,
  "next/cache": `export function revalidatePath() {}`,
  "next/server": `export function after() {}`,
  // E1289: o aviso e o registo de moderação ficam gravados (o AVISO-EQUIPE às partes; a ação e o detalhe da linha).
  "@/lib/notifications": `export async function notify(n) { (globalThis.__e1275Avisos ??= []).push(n); return { ok: true }; }`,
  "next/headers": `export async function headers() { return new Map(); } export async function cookies() { return { get() {}, getAll() { return []; } }; }`,
  "@/lib/supabase/server": `export async function createClient() {
    return { auth: { getUser: async () => ({ data: { user: globalThis.__e1275Sessao ? { id: globalThis.__e1275Sessao } : null } }) } };
  }`,
  "@/lib/supabase/admin": `export function createAdminClient() { return globalThis.__e1275Admin ?? null; }
    export { AVATARS_BUCKET } from "@/lib/avatar-image"; export const AVATAR_SIGNED_TTL = 60 * 30;`,
  "@/lib/data/admin-guard": `export async function exigirAdminAal2() { return true; } export async function ehAdmin() { return true; }`,
  "@/lib/data/moderacao-log": `export async function logModeracao(_c, autor, acao, alvo, alvoId, detalhe) { (globalThis.__e1275Log ??= []).push({ autor, acao, alvo, alvoId, detalhe }); }`,
  "@/lib/data/plano-efetivo": `export async function planoDoProprietario() { return "free"; }`,
  "@/lib/fiscal/registro": `export async function registrarDocumento(_admin, e) {
    const numero = "ENC-2026-" + String((globalThis.__e1275Docs ??= []).length + 1).padStart(6, "0");
    globalThis.__e1275Docs.push({ prefixo: e.prefixo, tipo: e.tipo, ref: e.ref, partes: e.partes, emitidoPor: e.emitidoPor, conteudo: e.conteudo({ numero }) });
    return { numero };
  }`,
  "@/lib/fiscal/conferencia-fechamento": `export async function fecharConferencia(_a, id, motivo) { (globalThis.__e1275Efeitos ??= []).push(["fecharConferencia", id, motivo]); return { fechou: true }; }`,
  "@/lib/automacao/servidor": `export async function aoEventoDaEstadia(_a, contratoId, ev) { (globalThis.__e1275Efeitos ??= []).push(["aoEventoDaEstadia", contratoId, ev.tipo]); return null; }`,
  "@/lib/respostas/servidor": `export async function cancelarProgramadas(_a, contratoId, motivo) { (globalThis.__e1275Efeitos ??= []).push(["cancelarProgramadas", contratoId, motivo]); return 0; }
    export async function reagendarProgramadas() { return 0; }`,
};

export async function resolve(spec, ctx, next) {
  if (spec in STUBS) return { url: "e1275:" + spec, shortCircuit: true };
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
  return next(spec, ctx);
}

export async function load(url, ctx, next) {
  if (url.startsWith("e1275:")) return { format: "module", source: STUBS[url.slice("e1275:".length)], shortCircuit: true };
  return next(url, ctx);
}
