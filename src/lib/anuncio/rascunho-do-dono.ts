/*
  ORDEM-DUET-1894 — o LEITOR ÚNICO do rascunho (draft_data) do anúncio: a barreira da publicação (updateProperty), o CEP
  do rascunho (E593), o editor e a prontidão de Meus imóveis / Início leem por aqui. A leitura vai pela RPC
  property_private_details, que só entrega o draft_data ao DONO (0339: `case when p.owner_id = auth.uid()`): o rascunho
  guarda a rua exata (C4) e nunca sai para outra pessoa. null = sem rascunho ou leitura falhou.
*/

/** O que a RPC devolve (uma linha, ou uma lista com uma linha). */
export function draftDataDaLeitura(priv: unknown): Record<string, unknown> | null {
  const linha = Array.isArray(priv) ? priv[0] : priv;
  const d = (linha as { draft_data?: unknown } | null | undefined)?.draft_data;
  return d && typeof d === "object" && !Array.isArray(d) ? (d as Record<string, unknown>) : null;
}

type ClienteRpc = { rpc: (fn: string, args: Record<string, unknown>) => PromiseLike<{ data: unknown; error: unknown }> };

/** Lê o draft_data do anúncio `id` como o dono autenticado no `cliente`; devolve também o erro (quem precisa distingue). */
export async function lerRascunhoDoDonoComErro(cliente: ClienteRpc, id: string): Promise<{ rascunho: Record<string, unknown> | null; erro: unknown }> {
  try {
    const { data, error } = await cliente.rpc("property_private_details", { prop_id: id });
    return { rascunho: error ? null : draftDataDaLeitura(data), erro: error ?? null };
  } catch (erro) {
    return { rascunho: null, erro };
  }
}

/**
 * ORDEM-DUET-1907/1915: a leitura do editor — se a primeira falhar, repete UMA vez. Falhando as duas, o erro devolvido
 * (o da segunda) é a marca de ilegível: a prontidão não dá nada por respondido e o editor avisa.
 */
export async function lerRascunhoDoDonoComRepeticao(cliente: ClienteRpc, id: string): Promise<{ rascunho: Record<string, unknown> | null; erro: unknown }> {
  const primeira = await lerRascunhoDoDonoComErro(cliente, id);
  if (!primeira.erro) return primeira;
  return lerRascunhoDoDonoComErro(cliente, id);
}

/** O draft_data do anúncio `id`, lido como o dono; null sem rascunho ou com a leitura a falhar. */
export async function lerRascunhoDoDono(cliente: ClienteRpc, id: string): Promise<Record<string, unknown> | null> {
  return (await lerRascunhoDoDonoComErro(cliente, id)).rascunho;
}
