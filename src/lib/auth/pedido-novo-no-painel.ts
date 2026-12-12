/**
 * E1391 D4 — com sessão, o pedido novo (e a edição, ?editar=) abre na casca do painel: /pedidos/novo vai para
 * /dashboard/pedidos/novo com a mesma query. Sem sessão, null: o visitante segue na página pública.
 */
export function pedidoNovoNoPainel(caminho: string, busca: string, logado: boolean): string | null {
  if (!logado || caminho.split(/[?#]/)[0] !== "/pedidos/novo") return null;
  return `/dashboard/pedidos/novo${busca}`;
}

/**
 * Pedido pendurado na página inicial (Pista 3, 12/12): o pré-carregamento de um link para /pedidos/novo, com sessão,
 * recebia o redirecionamento da D4, e esse pedido ficava pendurado na Vercel (a E2E da prévia esgotava os 45 s à espera
 * da rede parada). O link para um destino que o proxy redireciona com sessão NÃO pré-carrega (`prefetch={false}`); o
 * clique real passa pelo proxy e vai para o painel, como sempre. Para os outros destinos devolve undefined (o padrão
 * do Link fica como estava).
 */
export function prefetchDoLink(href: string): false | undefined {
  // A própria regra da D4 ignora a busca e a âncora; um endereço absoluto nunca é /pedidos/novo.
  return pedidoNovoNoPainel(href, "", true) !== null ? false : undefined;
}
