/*
  E1479 (Pista 4, ronda 6 sobre a F0, tela 21 "Respostas rápidas"). PURO. Os textos da tela e quando o formulário
  aparece. O limite vem de LIMITE_RESPOSTAS (25, o do mockup aprovado — decisão do Gerente de 13/12).
*/
import { LIMITE_RESPOSTAS } from "../respostas/regras.ts";

export const CTX_RESPOSTAS = `Até ${LIMITE_RESPOSTAS} respostas salvas para usar na conversa com 1 toque. A mensagem do seu anúncio vem primeiro.`;
export const CTA_NOVA_RESPOSTA = "Nova resposta rápida";
export const UM_TOQUE = "1 toque";

/** O formulário (e os modelos) aparece ao editar uma resposta ou quando se pede "Nova resposta rápida" — mesmo sem
 *  nenhuma salva, a tela abre na lista e no botão (F0-4, Pista 4, 14/12; antes abria com o formulário). */
export function formularioAberto(i: { pedido: boolean; editando: boolean; salvas: number }): boolean {
  return i.pedido || i.editando;
}
