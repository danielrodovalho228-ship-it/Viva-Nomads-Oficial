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

/**
 * E1391 D4 — com sessão, o pedido novo (e a edição, ?editar=) abre na casca do painel: /pedidos/novo vai para
 * /dashboard/pedidos/novo com a mesma query. Sem sessão, null: o visitante segue na página pública.
 */
export function pedidoNovoNoPainel(caminho: string, busca: string, logado: boolean): string | null {
  if (!logado || caminho.split(/[?#]/)[0] !== "/pedidos/novo") return null;
  return `/dashboard/pedidos/novo${busca}`;
}
