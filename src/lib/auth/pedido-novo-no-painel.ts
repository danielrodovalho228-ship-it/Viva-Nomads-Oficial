/**
 * E1391 D4 — com sessão, o pedido novo (e a edição, ?editar=) abre na casca do painel: /pedidos/novo vai para
 * /dashboard/pedidos/novo com a mesma query. Sem sessão, null: o visitante segue na página pública.
 */
export function pedidoNovoNoPainel(caminho: string, busca: string, logado: boolean): string | null {
  if (!logado || caminho.split(/[?#]/)[0] !== "/pedidos/novo") return null;
  return `/dashboard/pedidos/novo${busca}`;
}
