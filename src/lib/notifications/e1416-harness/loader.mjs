// Harness de teste (E1416, remordida da Pista 3 no #4859): carrega o envio REAL do código de acesso
// (src/lib/auth/codigo-por-email.ts) e o registo REAL da entrada (src/lib/seguranca/registrar-entrada-servidor.ts) no
// node --test. Ao contrário dos harness do E1287 e da entrada, o modelo do e-mail, o htmlDoTexto e o sendEmail ficam
// REAIS: o e-mail sai pelo sendEmail até ao Resend falso e é lido por dentro. Só as bordas são dublês:
//   • o cliente de serviço (globalThis.__e1416Admin);
//   • a ligação mágica do Auth, que devolve o código de globalThis.__e1416Codigo;
//   • o "server-only" (fora do Next não há o que guardar).
import { existsSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import { dirname, resolve as pr } from "node:path";

const RAIZ = pr(dirname(fileURLToPath(import.meta.url)), "../../../..");
const STUBS = {
  "server-only": `export {};`,
  "@/lib/supabase/admin": `export function createAdminClient() { return globalThis.__e1416Admin ?? null; }`,
  "@/lib/auth/cadastro-fechado": `export async function linkMagicoParaContaExistente() {
    return { data: { properties: { email_otp: globalThis.__e1416Codigo } }, error: null };
  }`,
};

export async function resolve(spec, ctx, next) {
  if (spec in STUBS) return { url: "e1416:" + spec, shortCircuit: true };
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
  if (url.startsWith("e1416:")) return { format: "module", source: STUBS[url.slice("e1416:".length)], shortCircuit: true };
  return next(url, ctx);
}
