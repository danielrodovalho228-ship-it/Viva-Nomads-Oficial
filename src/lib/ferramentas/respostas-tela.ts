/*
  E1479 (Pista 4, ronda 6 sobre a F0, tela 21 "Respostas rápidas"). PURO. Os textos da tela e quando o formulário
  aparece. O limite vem de LIMITE_RESPOSTAS (20 no código; o mockup diz 25 — decisão do Gerente, não daqui).
*/
import { LIMITE_RESPOSTAS } from "../respostas/regras.ts";

export const CTX_RESPOSTAS = `Até ${LIMITE_RESPOSTAS} respostas salvas para usar na conversa com 1 toque. A mensagem do seu anúncio vem primeiro.`;
export const CTA_NOVA_RESPOSTA = "Nova resposta rápida";
export const UM_TOQUE = "1 toque";

/** O formulário (e os modelos) aparece sem nenhuma resposta salva, ao editar uma, ou quando se pede "Nova resposta rápida". */
export function formularioAberto(i: { pedido: boolean; editando: boolean; salvas: number }): boolean {
  return i.pedido || i.editando || i.salvas === 0;
}
