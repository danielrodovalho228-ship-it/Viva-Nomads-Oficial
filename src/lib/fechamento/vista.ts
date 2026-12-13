/*
  E1472 (7): a tela do Fechamento mostra a LISTA dos fechamentos ou o DETALHE de um (o assistente), nunca os dois
  empilhados. PURO (testado em e1472-f0-fluxos.test.ts).
   - pedido (um `?c=` na URL, vindo da lista ou de um aviso) → o detalhe;
   - sem pedido, com um fechamento só → o detalhe (não há o que escolher);
   - sem pedido, com dois ou mais → a lista (a pessoa escolhe);
   - o `?c=` que não é deste dono → a lista, com "Não encontramos esse fechamento";
   - nada para mostrar → o estado vazio.
*/
export type VistaDoFechamento = "lista" | "detalhe" | "vazio";

/**
 * E1475 (tela 15): `listaPrimeiro` — dentro de Ferramentas, sem pedido, a lista (o cartão por contrato e "Ver o
 * fechamento") abre mesmo com um fechamento só.
 */
export function vistaDoFechamento(i: { pedido: boolean; linhas: number; naoEncontrado: boolean; temContexto: boolean; listaPrimeiro?: boolean }): VistaDoFechamento {
  if (i.naoEncontrado && i.linhas > 0) return "lista";
  if (i.temContexto && (i.pedido || (i.linhas <= 1 && !i.listaPrimeiro))) return "detalhe";
  if (i.linhas > 0) return "lista";
  return i.temContexto ? "detalhe" : "vazio";
}

/** E1472 (7): o passo desativado do assistente diz o porquê — o passo que falta concluir antes dele. */
export function porqueDoPassoFechado(i: number, maxReached: number, steps: readonly string[]): string {
  const falta = Math.min(Math.max(maxReached, 0), Math.max(i - 1, 0));
  return `Abre depois de concluir o passo ${falta + 1}, ${steps[falta]}.`;
}

/** E1475: o voltar do assistente. Dentro de Ferramentas já há o "← Voltar" das ferramentas: nenhum segundo voltar. */
export function voltarDoAssistente(pathname: string): { href: string; rotulo: string } | null {
  return pathname.startsWith("/dashboard/ferramentas/") ? null : { href: "/dashboard/leads", rotulo: "Interessados" };
}
