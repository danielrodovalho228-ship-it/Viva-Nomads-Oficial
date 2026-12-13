/*
  A2 (decisão do Daniel): o que se segue à publicação. Publicar um anúncio NOVO leva a Meus anúncios com ?publicado=<id>,
  onde as instruções de chegada e da casa aparecem como bloco opcional (a mesma fonte do fluxo do contrato). Rascunho,
  edição e o caminho da qualificação seguem como antes.
*/

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function destinoDepoisDeSalvar(p: { asDraft: boolean; editando: boolean; id: string | undefined | null; destinoQual: string | null }): string {
  if (p.destinoQual) return p.destinoQual;
  if (!p.asDraft && !p.editando && p.id && UUID_RE.test(p.id)) return `/dashboard/imoveis?publicado=${p.id}`;
  return "/dashboard/imoveis";
}

/** O id de ?publicado= só vale como UUID; qualquer outra coisa é ignorada. */
export function idPublicadoDaUrl(v: unknown): string | null {
  return typeof v === "string" && UUID_RE.test(v) ? v : null;
}
