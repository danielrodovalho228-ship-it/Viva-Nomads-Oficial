/*
  §28/§29 — abrir uma conversa custa UMA ação do servidor (o "lote": visita, visita de avaliação, ficha do pet e cartões
  da conversa, lidos em paralelo por dadosAoAbrirConversa). As ações do servidor andam em fila, uma de cada vez por
  cliente: quatro ações eram quatro idas e voltas seguidas.

  Regra de cada cartão (módulo puro, sem React, para o teste):
    • inicial === undefined → o cartão é usado fora da conversa, sem lote: lê sozinho, como sempre;
    • inicial === null, ou de outra conversa → o lote desta conversa ainda não chegou: espera (não dispara ação);
    • releitura (depois de uma ação no cartão) → lê sozinho.
  O que mostra: o que leu sozinho para ESTA conversa; senão a parte do lote DESTA conversa; nunca o de outra.
*/

/** A parte do lote que cabe a um cartão, marcada com a conversa a que pertence. */
export type Parte<T> = { chave: string; valor: T };

/** undefined = sem lote (o cartão lê sozinho); null = o lote ainda não chegou. */
export type Inicial<T> = Parte<T> | null | undefined;

/** O cartão deve ler sozinho? Só sem lote ou na releitura depois de uma ação. */
export function leSozinho(inicial: Inicial<unknown>, versao: number): boolean {
  return inicial === undefined || versao > 0;
}

/** O que o cartão mostra para a conversa `chave`. */
export function valorDoCartao<T>(lido: Parte<T> | null, inicial: Inicial<T>, chave: string): T | null {
  if (lido && lido.chave === chave) return lido.valor;
  if (inicial && inicial.chave === chave) return inicial.valor;
  return null;
}

/**
 * A parte do lote para um cartão. Sem conversa com lote (demonstração, conversa sem imóvel ou sem a outra pessoa) →
 * undefined (o cartão segue a regra antiga, se chegar a montar); lote de outra conversa ou ainda a caminho → null.
 * `chaveDoCartao`: a chave com que o cartão se identifica, quando não é a da conversa (a avaliação usa o imóvel).
 */
export function parteDoLote<L, K extends keyof L>(lote: Parte<L> | null, chaveLote: string | null, campo: K, chaveDoCartao?: string): Inicial<L[K]> {
  if (!chaveLote) return undefined;
  if (!lote || lote.chave !== chaveLote) return null;
  return { chave: chaveDoCartao ?? chaveLote, valor: lote.valor[campo] };
}
