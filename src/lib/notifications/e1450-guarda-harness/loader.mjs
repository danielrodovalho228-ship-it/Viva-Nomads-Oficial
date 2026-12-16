// Harness de teste (E1450): carrega a guarda REAL dos 30 dias (src/lib/notifications/aviso-do-anuncio-servidor.ts) e o
// aviso REAL das buscas salvas (src/lib/data/alerta-busca-servidor.ts) no node --test, trocando só as bordas:
// "server-only", o cliente de serviço (o falso em globalThis.__e1450Admin), a leitura do anúncio (globalThis.__e1450Imovel),
// os tempos de rota (sem destino cadastrado nos testes) e a fila dos proativos. A fila falsa grava em emails_proativos
// pela MESMA chave da fila real (chaveProativo de proativos.ts, que entra de verdade) e o despacho só regista quem foi
// despachado: o envio do e-mail tem os seus testes.
import { existsSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import { dirname, resolve as pr } from "node:path";

const RAIZ = pr(dirname(fileURLToPath(import.meta.url)), "../../../..");
const STUBS = {
  "server-only": `export {};`,
  "@/lib/supabase/admin": `export function createAdminClient() { return globalThis.__e1450Admin ?? null; }`,
  "@/lib/data/properties": `export async function getProperty() { return globalThis.__e1450Imovel ?? null; }`,
  "@/lib/data/tempos": `export async function resolverDestino() { return null; } export async function temposAte() { return null; }`,
  "@/lib/notifications/proativos-servidor": `
    import { chaveProativo } from "@/lib/notifications/proativos";
    export async function enfileirarProativo(admin, p) {
      const { error } = await admin.from("emails_proativos").insert({
        usuario_id: p.usuarioId, evento: p.evento, ref_id: p.refId, chave: chaveProativo(p.usuarioId, p.evento, p.refId, p.ciclo), extra: p.extra ?? {},
      });
      return !error;
    }
    export async function despacharProativos(_a, u) { (globalThis.__e1450Despachos ??= []).push(u); return "vazio"; }
    export async function despacharTodosProativos() { return { pessoas: 0, enviados: 0 }; }`,
};

export async function resolve(spec, ctx, next) {
  if (spec in STUBS) return { url: "e1450g:" + spec, shortCircuit: true };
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
  if (url.startsWith("e1450g:")) return { format: "module", source: STUBS[url.slice("e1450g:".length)], shortCircuit: true };
  return next(url, ctx);
}
