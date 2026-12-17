// Harness de teste (cura da Pista 3 no #4719): carrega as ações REAIS de dinheiro (perfil-actions: documento e nota
// fiscal; recebimento-actions: chave Pix) no node --test, trocando só as bordas por dublês:
//   - a sessão (globalThis.__cgUser: { id, email } ou null);
//   - o banco de serviço (globalThis.__cgAdmin: lê o perfil de __cgPerfil e grava cada escrita em __cgEscritas);
//   - o conferir do código no Auth (codigoConfere: regista cada chamada em __cgConferidos e responde __cgCodigoValido).
// A guarda (exigirCodigoDinheiro) e as validações correm de verdade.
import { existsSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import { dirname, resolve as pr } from "node:path";

const RAIZ = pr(dirname(fileURLToPath(import.meta.url)), "../../../..");
const STUBS = {
  "server-only": `export {};`,
  "next/cache": `export function revalidatePath() {}`,
  // E1460 fatia 2 (#4621): perfil-actions corre a emissão dos recibos à espera depois da resposta (after); aqui não corre.
  "next/server": `export function after() {}`,
  "next/headers": `export async function headers() { return new Map(); } export async function cookies() { return { get() {}, getAll() { return []; } }; }`,
  "@/lib/supabase/server": `export async function createClient() {
    return { auth: { getUser: async () => ({ data: { user: globalThis.__cgUser ?? null } }) } };
  }`,
  "@/lib/supabase/admin": `export function createAdminClient() {
    const escrever = (tabela, tipo, dados) => { (globalThis.__cgEscritas ??= []).push({ tabela, tipo, dados }); return { error: null }; };
    return {
      from(tabela) {
        return {
          select() { return { eq() { return { maybeSingle: async () => ({ data: globalThis.__cgPerfil ?? null, error: null }) }; } }; },
          update(dados) { return { eq: async () => escrever(tabela, "update", dados) }; },
          upsert: async (dados) => escrever(tabela, "upsert", dados),
          delete() { return { eq: async () => escrever(tabela, "delete", null) }; },
        };
      },
    };
  }`,
  "@/lib/data/telefone-actions": `export async function getTelefoneEstado() { return null; }`,
  "@/lib/seguranca/confirmacao-dinheiro-servidor": `export async function codigoConfere(eu, codigo) {
    (globalThis.__cgConferidos ??= []).push({ eu, codigo });
    return globalThis.__cgCodigoValido === true;
  }
  export async function quemSouEuParaDinheiro(supabase) {
    if (!supabase) return null;
    const { data } = await supabase.auth.getUser();
    const u = data.user;
    return u?.id && u.email ? { id: u.id, email: u.email.toLowerCase() } : null;
  }`,
};

export async function resolve(spec, ctx, next) {
  if (spec in STUBS) return { url: "cg:" + spec, shortCircuit: true };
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
  if (url.startsWith("cg:")) return { format: "module", source: STUBS[url.slice("cg:".length)], shortCircuit: true };
  return next(url, ctx);
}
