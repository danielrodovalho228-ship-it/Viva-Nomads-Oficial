// Fecho da Pista 3 (PR 4307): o harness do E1275 SEM o dublê do observador da QA — a guarda verdadeira
// (src/lib/qa/observador.ts + observador-regras.ts) corre sobre o banco falso (profiles.qa_admin).
// Harness de teste (E1275, a função única de encerramento): carrega as ações REAIS da jornada de teste
// (src/lib/data/jornada-teste-actions.ts) e a função única de encerramento no node --test, trocando só as bordas por
// dublês: o cliente da sessão (globalThis.__e1275Sessao: o utilizador), o de serviço (globalThis.__e1275Admin, o banco
// falso), a guarda de admin com AAL2 (sempre admin), o observador da QA (globalThis.__e1275Qa: o id da conta QA, que
// recebe a frase de recusa), o registo de moderação, o plano do dono, e as consequências com efeito fora do banco
// falso — o registo de documentos (grava em __e1275Docs), o fecho da conferência, a automação dos parceiros e as
// mensagens programadas (gravam em __e1275Efeitos).
import { existsSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import { dirname, resolve as pr } from "node:path";

const RAIZ = pr(dirname(fileURLToPath(import.meta.url)), "../../../..");
export const RECUSA_QA = "A conta de QA só lê: esta ação é da conta da equipe.";
const STUBS = {
  "server-only": `export {};`,
  "next/cache": `export function revalidatePath() {}`,
  // E1289: a função única passa a importar o aviso (cancelarContratoPelaEquipe) — dublê sem efeito, como no e1275-harness.
  "@/lib/notifications": `export async function notify() { return { ok: true }; }`,
  "@/lib/supabase/server": `export async function createClient() {
    return { auth: { getUser: async () => ({ data: { user: globalThis.__e1275Sessao ? { id: globalThis.__e1275Sessao } : null } }) } };
  }`,
  "@/lib/supabase/admin": `export function createAdminClient() { return globalThis.__e1275Admin ?? null; }`,
  "@/lib/data/admin-guard": `export async function exigirAdminAal2() { return true; } export async function ehAdmin() { return true; }`,
  "@/lib/data/moderacao-log": `export async function logModeracao() {}`,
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
  if (spec in STUBS) return { url: "f4307:" + spec, shortCircuit: true };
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
  if (url.startsWith("f4307:")) return { format: "module", source: STUBS[url.slice("f4307:".length)], shortCircuit: true };
  return next(url, ctx);
}
