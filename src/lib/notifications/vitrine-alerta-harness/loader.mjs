// Harness do alerta da vitrine (ORDEM-DUET-2045 §2, PR 4432): carrega o alertas-operacionais.ts REAL no node --test e
// troca só a infraestrutura por dublês. O banco falso (automacoes_envios com chave única → 23505 na repetição), o
// notify e a lista dos admins vêm de globalThis.__VITRINE. Não entra no app.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import ts from "typescript";

const ALVO = "/src/lib/notifications/alertas-operacionais.ts";
const G = "(globalThis.__VITRINE ??= {})";
const DUBLES = {
  "server-only": `export {};`,
  "@/lib/supabase/admin": `export const createAdminClient = () => ${G}.admin ?? null;`,
  "./index": `export const notify = async (p) => { (${G}.enviados ??= []).push(p); };`,
  "./push-admins": `export const adminsPorAviso = async () => ${G}.admins ?? [];`,
  "@/lib/seguranca/codigo-acesso": `export const TAMANHO_CODIGO = 6;`,
  "@/lib/busca/ocupacao-busca": `export const chaveAlertaOcupacao = (a) => "alerta_ocupacao:" + a.toISOString().slice(0, 13);`,
};

// Módulos puros que o alertas-operacionais.ts importa pelo apelido "@/": carregam o ficheiro REAL (sem dublê).
const REAIS = {
  "@/lib/datas-brasilia": new URL("../../datas-brasilia.ts", import.meta.url).href,
  // Central, fatia 4a: a cópia que falha abre o alerta da Central (a origem e o título vêm daqui).
  "@/lib/central/alertas-central": new URL("../../central/alertas-central.ts", import.meta.url).href,
};

export async function resolve(spec, ctx, next) {
  if (ctx.parentURL?.startsWith("file:") && fileURLToPath(ctx.parentURL).endsWith(ALVO) && spec in DUBLES) {
    return { url: "vitrine:" + spec, shortCircuit: true };
  }
  if (ctx.parentURL?.startsWith("file:") && fileURLToPath(ctx.parentURL).endsWith(ALVO) && spec in REAIS) {
    return { url: REAIS[spec], shortCircuit: true };
  }
  return next(spec, ctx);
}

export async function load(url, ctx, next) {
  if (url.startsWith("vitrine:")) return { format: "module", source: DUBLES[url.slice(8)], shortCircuit: true };
  if (url.startsWith("file:") && fileURLToPath(url).endsWith(ALVO)) {
    const src = readFileSync(fileURLToPath(url), "utf8");
    const out = ts.transpileModule(src, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } });
    return { format: "module", source: out.outputText, shortCircuit: true };
  }
  return next(url, ctx);
}
