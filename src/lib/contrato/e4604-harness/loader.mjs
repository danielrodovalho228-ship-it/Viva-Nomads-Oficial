// Harness de teste (Pista 3, mordida do #4604): carrega o contrato-telas-servidor.ts e o lembrete-assinatura-actions.ts
// REAIS no node --test e troca só as bordas: a sessão (createClient devolve o banco falso com auth.getUser do
// globalThis.__e4604.user), o cliente de serviço (o mesmo banco falso), o envio da mensagem (sendMessage grava em
// globalThis.__e4604.enviadas) e o detalhe do contrato (getContratoParaAssinar devolve globalThis.__e4604.contrato).
// As leituras (perfis, o último lembrete, os blocos, a âncora, a conta do 1.º bloco) correm de verdade. Só os testes o registram.
import { existsSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import { dirname, resolve as pr } from "node:path";

const RAIZ = pr(dirname(fileURLToPath(import.meta.url)), "../../../..");
const STUBS = {
  "server-only": `export {};`,
  "next/cache": `export function revalidatePath() {} export function revalidateTag() {}`,
  "@/lib/supabase/server": `export async function createClient() {
    const g = globalThis.__e4604; if (!g?.sessao) return null;
    return { auth: { getUser: async () => ({ data: { user: g.user ?? null }, error: null }) }, from: (t) => g.sessao.from(t) };
  }`,
  "@/lib/supabase/admin": `export function createAdminClient() { return globalThis.__e4604?.admin ?? null; }`,
  "@/lib/data/actions": `export async function sendMessage(m) { const g = globalThis.__e4604; (g.enviadas ??= []).push(m); return g.resposta ?? { ok: true }; }`,
  "@/lib/data/contrato-assinar-actions": `export async function getContratoParaAssinar() { const g = globalThis.__e4604; if (g.contratoLanca) throw new Error("x"); return g.contrato ?? null; }`,
};

export async function resolve(spec, ctx, next) {
  if (spec in STUBS) return { url: "e4604:" + spec, shortCircuit: true };
  const tentar = (base) => {
    for (const ext of ["", ".ts", ".tsx"]) if (existsSync(base + ext) && /\.\w+$/.test(base + ext)) return pathToFileURL(base + ext).href;
    return null;
  };
  if (spec.startsWith("@/")) {
    const url = tentar(pr(RAIZ, "src", spec.slice(2))) ?? tentar(pr(RAIZ, "src", spec.slice(2), "index"));
    if (url) return { url, shortCircuit: true };
  }
  if ((spec.startsWith("./") || spec.startsWith("../")) && ctx.parentURL?.startsWith("file:") && !/\.\w+$/.test(spec)) {
    const base = pr(dirname(fileURLToPath(ctx.parentURL)), spec);
    const url = tentar(base) ?? tentar(pr(base, "index"));
    if (url) return { url, shortCircuit: true };
  }
  return next(spec, ctx);
}

export async function load(url, ctx, next) {
  if (url.startsWith("e4604:")) return { format: "module", source: STUBS[url.slice("e4604:".length)], shortCircuit: true };
  return next(url, ctx);
}
