// Harness da vigia (ORDEM-DUET-2054/2055): carrega a rota REAL /api/cron/vigia-suite, a vigia-suite.ts REAL e o
// alertas-operacionais.ts REAL no node --test, resolvendo o "@/" para src/. Só a infraestrutura vira dublê: o banco
// (automacoes_envios com chave única → 23505 na repetição), o notify e a lista dos admins vêm de globalThis.__VIGIA.
// A rede do GitHub é o globalThis.fetch trocado no teste. Não entra no app.
import { existsSync } from "node:fs";
import { dirname, resolve as pr } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const RAIZ = pr(dirname(fileURLToPath(import.meta.url)), "../../../..");
const G = "(globalThis.__VIGIA ??= {})";
const DUBLES = {
  "server-only": `export {};`,
  "@/lib/supabase/admin": `export const createAdminClient = () => ${G}.admin ?? null;`,
  // `atraso` (ms, real): o envio demora — a prova G7 de que a rota espera o alerta antes de responder.
  "@/lib/notifications/index": `export const notify = async (p) => { const g = ${G}; if (g.atraso) await new Promise((ok) => setTimeout(ok, g.atraso)); (g.enviados ??= []).push(p); };`,
  "@/lib/notifications/push-admins": `export const adminsPorAviso = async () => ${G}.admins ?? [];`,
  "@/lib/seguranca/codigo-acesso": `export const TAMANHO_CODIGO = 6;`,
  "@/lib/busca/ocupacao-busca": `export const chaveAlertaOcupacao = (a) => "alerta_ocupacao:" + a.toISOString().slice(0, 13);`,
};
const ALERTAS = "/src/lib/notifications/alertas-operacionais.ts";

export async function resolve(spec, ctx, next) {
  let chave = spec;
  if (ctx.parentURL?.startsWith("file:") && fileURLToPath(ctx.parentURL).endsWith(ALERTAS) && spec.startsWith("./")) chave = "@/lib/notifications/" + spec.slice(2);
  if (spec === "next/server") return next("next/server.js", ctx);
  if (chave in DUBLES) return { url: "vigia:" + chave, shortCircuit: true };
  if (spec.startsWith("@/")) {
    const base = pr(RAIZ, "src", spec.slice(2));
    for (const ext of ["", ".ts", ".tsx"]) {
      if (/\.\w+$/.test(base + ext) && existsSync(base + ext)) return { url: pathToFileURL(base + ext).href, shortCircuit: true };
    }
  }
  return next(spec, ctx);
}

export async function load(url, ctx, next) {
  if (url.startsWith("vigia:")) return { format: "module", source: DUBLES[url.slice(6)], shortCircuit: true };
  return next(url, ctx);
}
