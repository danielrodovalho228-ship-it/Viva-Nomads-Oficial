/**
 * Pré-carregamento só com intenção nos links do painel logado (§39; a 4.ª via das Dúvidas do #4855).
 *
 * O Next pré-carrega cada link que aparece no ecrã, e cada pré-carregamento passa pelo proxy, que pergunta ao login.
 * No painel, o link só pré-carrega quando há intenção (o rato por cima, o dedo toca, o foco do teclado): a troca de área
 * continua rápida e as perguntas ao abrir a tela caem.
 *
 * - `explicito`: o prefetch que quem usa o link escolheu à mão. Vale sempre (os logotipos do E1025/E1031 ficam false).
 * - Fora do painel: `undefined` (o link não recebe a chave; o padrão do Next fica intacto).
 * - No painel: `false` até haver intenção; depois `null`, o pré-carregamento normal do Next.
 */
export type Prefetch = boolean | "auto" | null | undefined;

export function prefetchDoLink(o: { explicito: Prefetch; noPainel: boolean; intencao: boolean }): Prefetch {
  if (o.explicito !== undefined) return o.explicito;
  if (!o.noPainel) return undefined;
  return o.intencao ? null : false;
}
