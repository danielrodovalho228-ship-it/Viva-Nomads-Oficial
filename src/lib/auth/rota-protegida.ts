/**
 * E1315 — A lista ÚNICA do que é área protegida (pede sessão): a guarda das rotas (src/proxy.ts) e o vigia das 24
 * horas (AuthProvider) leem esta função e nenhuma outra. Função pura; a query e a âncora não contam.
 * /pedidos/novo é público (o formulário pede a entrada só ao enviar).
 */
export function rotaProtegida(caminho: string): boolean {
  const p = caminho.split(/[?#]/)[0];
  if (p === "/pedidos/novo") return false;
  return p.startsWith("/dashboard") || p.startsWith("/qualificar") || p.startsWith("/admin") || p === "/pedidos" || p.startsWith("/pedidos/");
}
