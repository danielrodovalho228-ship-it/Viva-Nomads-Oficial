// Harness de teste (Central, fatia 4e): carrega o servidor REAL do rasto (src/lib/central/rasto-servidor.ts) no
// node --test, trocando só o "server-only" (que no Next impede a importação no cliente). Os imports relativos sem
// extensão (como no Next) resolvem para o .ts. O cliente Supabase é um dublê passado pelo próprio teste.
export async function resolve(spec, ctx, next) {
  if (spec === "server-only") return { url: "rasto:server-only", shortCircuit: true };
  if (spec.startsWith(".") && !/\.[cm]?[jt]sx?$/.test(spec)) return next(`${spec}.ts`, ctx);
  return next(spec, ctx);
}
export async function load(url, ctx, next) {
  if (url === "rasto:server-only") return { format: "module", source: "export {};", shortCircuit: true };
  return next(url, ctx);
}
