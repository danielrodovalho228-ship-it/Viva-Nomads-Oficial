// Harness de teste (E1287): carrega o envio REAL do código (src/lib/auth/codigo-por-email.ts) e os alertas REAIS da
// equipe (src/lib/notifications/alertas-operacionais.ts e push-admins.ts) no node --test, trocando só as bordas por
// dublês:
//   • o cliente de serviço (globalThis.__e1287Admin);
//   • a ligação mágica do Auth, que devolve o código de globalThis.__e1287Codigo;
//   • o envio do e-mail à pessoa (grava em globalThis.__e1287Emails) e o modelo do e-mail;
//   • o notify dos alertas (grava em globalThis.__e1287Notify; lança se globalThis.__e1287NotifyLanca);
//   • o envio de push dos avisos de CEO (não usado aqui).
// Para a N1-F, um módulo importado com "?tam=8" vê um TAMANHO_CODIGO dublê de 8 (o resto da constante é a real) e um
// TAMANHO_CODIGO_ASSINATURA dublê de 8 (o campo do aditivo, ORDEM-1698).
import { existsSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import { dirname, resolve as pr } from "node:path";

const RAIZ = pr(dirname(fileURLToPath(import.meta.url)), "../../../..");
const REAL_CODIGO_ACESSO = pathToFileURL(pr(RAIZ, "src/lib/seguranca/codigo-acesso.ts")).href;
const STUBS = {
  "server-only": `export {};`,
  "@/lib/supabase/admin": `export function createAdminClient() { return globalThis.__e1287Admin ?? null; }`,
  "@/lib/auth/cadastro-fechado": `export async function linkMagicoParaContaExistente() {
    return { data: { properties: { email_otp: globalThis.__e1287Codigo } }, error: null };
  }`,
  "@/lib/notifications/email": `export async function sendEmail(m) { (globalThis.__e1287Emails ??= []).push(m); return { error: null }; }`,
  "@/lib/notifications/templates-supabase": `export function emailComCodigo(novo, codigo) { return { assunto: "Seu código", html: "<p>" + codigo + "</p>" }; }`,
  "notify": `export function notify(p) {
    if (globalThis.__e1287NotifyLanca) throw new Error("notify rebentou");
    (globalThis.__e1287Notify ??= []).push(p);
    return Promise.resolve({ ok: true });
  }`,
  "push": `export async function sendPushParaUsuarios() { return 0; }`,
  "tamAss8": `export const TAMANHO_CODIGO_ASSINATURA = 8;`,
  "tam8": `export * from ${JSON.stringify(REAL_CODIGO_ACESSO)};
  export const TAMANHO_CODIGO = 8;`,
};

const de = (ctx, nome) => !!ctx.parentURL && fileURLToPath(ctx.parentURL.split("?")[0]).endsWith(nome);

export async function resolve(spec, ctx, next) {
  if (spec in STUBS && !["notify", "push", "tam8", "tamAss8"].includes(spec)) return { url: "e1287:" + spec, shortCircuit: true };
  if (spec === "./index" && de(ctx, "alertas-operacionais.ts")) return { url: "e1287:notify", shortCircuit: true };
  if (spec === "./push" && de(ctx, "push-admins.ts")) return { url: "e1287:push", shortCircuit: true };
  if (/contrato-codigo-tamanho(?:\.ts)?$/.test(spec) && ctx.parentURL?.includes("?tam=8")) return { url: "e1287:tamAss8", shortCircuit: true };
  if (/(?:^@\/lib|\.\.)\/seguranca\/codigo-acesso(?:\.ts)?$/.test(spec) && ctx.parentURL?.includes("?tam=8")) return { url: "e1287:tam8", shortCircuit: true };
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
  if (url.startsWith("e1287:")) return { format: "module", source: STUBS[url.slice("e1287:".length)], shortCircuit: true };
  return next(url, ctx);
}
