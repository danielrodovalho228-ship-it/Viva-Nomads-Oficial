// Harness de teste (Central, fatia 1b): carrega o servidor REAL da revisão (src/lib/central/revisao-servidor.ts) no
// node --test, trocando só o "server-only" (que no Next impede a importação no cliente). O cliente Supabase é um dublê
// passado pelo próprio teste.
export async function resolve(spec, ctx, next) {
  if (spec === "server-only") return { url: "revisao:server-only", shortCircuit: true };
  return next(spec, ctx);
}
export async function load(url, ctx, next) {
  if (url === "revisao:server-only") return { format: "module", source: "export {};", shortCircuit: true };
  return next(url, ctx);
}
