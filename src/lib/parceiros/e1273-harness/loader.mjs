// Harness de teste (E1273, a denúncia de nota): carrega a ação REAL denunciaNotaProcedente de
// src/lib/parceiros/admin-actions.ts no node --test, trocando só as bordas por dublês: o cliente da sessão (equipe com
// AAL2) e o de serviço (globalThis.__e1273Admin, o banco falso), o observador da QA (sempre livre), o registo de
// moderação, o envio de e-mail e o aviso (grava em __e1273Avisos). A resposta da equipe (responderComoAdmin) grava em
// __e1273Respostas e faz no banco falso o que a real faz ao chamado: mensagem visível e status "aguardando_usuario".
// resolverChamadoPelaDecisao, as regras e o motivo entram de verdade.
import { existsSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import { dirname, resolve as pr } from "node:path";

const RAIZ = pr(dirname(fileURLToPath(import.meta.url)), "../../../..");
const STUBS = {
  "server-only": `export {};`,
  "next/cache": `export function revalidatePath() {}`,
  "@/lib/supabase/server": `export async function createClient() {
    return {
      auth: { getUser: async () => ({ data: { user: { id: globalThis.__e1273Equipe } } }) },
      from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: { role: "admin" } }) }) }) }),
    };
  }`,
  "@/lib/supabase/admin": `export function createAdminClient() { return globalThis.__e1273Admin ?? null; }`,
  "@/lib/data/admin-guard": `export async function sessaoAal2() { return true; }`,
  "@/lib/qa/observador": `export async function recusaObservador() { return null; }`,
  "@/lib/data/moderacao-log": `export async function logModeracao() {}`,
  "@/lib/notifications/email": `export async function sendEmail() { return { ok: true }; }`,
  "@/lib/notifications": `export async function notify(p) { (globalThis.__e1273Avisos ??= []).push(p); }`,
  "@/lib/data/atendimento-actions": `export async function responderComoAdmin(id, texto, interno) {
    if (globalThis.__e1273RespostaFalha) return { ok: false, error: "falha forçada da resposta" };
    (globalThis.__e1273Respostas ??= []).push({ id, texto, interno });
    const a = globalThis.__e1273Admin;
    await a.from("chamado_mensagens").insert({ chamado_id: id, autor: "admin", autor_id: globalThis.__e1273Equipe, corpo: texto, interno });
    if (!interno) await a.from("chamados").update({ status: "aguardando_usuario" }).eq("id", id);
    return { ok: true };
  }`,
};

export async function resolve(spec, ctx, next) {
  if (spec in STUBS) return { url: "e1273:" + spec, shortCircuit: true };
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
  if (url.startsWith("e1273:")) return { format: "module", source: STUBS[url.slice("e1273:".length)], shortCircuit: true };
  return next(url, ctx);
}
