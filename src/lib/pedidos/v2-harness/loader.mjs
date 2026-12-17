// Harness de teste (V2 da varredura): carrega o aviso REAL de renovação do pedido (src/lib/pedidos/aviso-renovar-servidor.ts)
// no node --test, trocando só as bordas: "server-only" e a fila dos proativos, que grava em emails_proativos pela MESMA
// chave da fila real (chaveProativo de proativos.ts, que entra de verdade) e devolve false em qualquer erro, 23505
// incluído, como a real. Só os testes o registram.
import { existsSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import { dirname, resolve as pr } from "node:path";

const RAIZ = pr(dirname(fileURLToPath(import.meta.url)), "../../../..");
const STUBS = {
  "server-only": `export {};`,
  "@/lib/supabase/admin": `export function createAdminClient() { return null; }`,
  "@/lib/notifications/proativos-servidor": `
    import { chaveProativo } from "@/lib/notifications/proativos";
    export async function enfileirarProativo(admin, p) {
      const { error } = await admin.from("emails_proativos").insert({
        usuario_id: p.usuarioId, evento: p.evento, ref_id: p.refId, chave: chaveProativo(p.usuarioId, p.evento, p.refId, p.ciclo), extra: p.extra ?? {},
      });
      return !error;
    }`,
};

export async function resolve(spec, ctx, next) {
  if (spec in STUBS) return { url: "v2h:" + spec, shortCircuit: true };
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
  if (url.startsWith("v2h:")) return { format: "module", source: STUBS[url.slice("v2h:".length)], shortCircuit: true };
  return next(url, ctx);
}
