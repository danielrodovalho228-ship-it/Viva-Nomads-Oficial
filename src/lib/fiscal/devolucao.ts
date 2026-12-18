/*
  Regras da devolução da caução (PURO, node --test). O proprietário declara
  quanto devolveu; o inquilino confirma. A plataforma nunca movimenta o valor.
*/

import { MOTIVOS_DO_ZERO, msgSemValorADevolver, type MotivoDoZero } from "../caucao/devolucao-nos-itens.ts";

export const STATUS_CONTRATO_ENCERRADO = ["encerrado_em_acerto", "encerrado_sem_renovacao", "concluido"] as const;
export const MEIOS_DEVOLUCAO = ["pix", "transferencia", "dinheiro", "outro"] as const;

export function regraDevolucao(e: {
  statusContrato: string;
  caucaoTotal: number;
  valorDevolvido: number;
  dataDevolucao: string;
  meio: string;
  jaTemAcerto: boolean;
  /**
   * E1261 PR 3 (ORDEM-1399; lote 28) e PR 4 (lote 36, 1): no regime dos itens, a caução fecha só quando a soma das
   * devoluções confirmadas atinge o valor devido — o dono regista outra enquanto falta, uma de cada vez. O valor é o devido
   * agora, inteiro, calculado pelo servidor (o número da tela não conta); com zero, a recusa diz o motivo (lote 37). Ausente:
   * o regime antigo, exatamente como está (D13).
   */
  regimeDosItens?: { aguardando: boolean; devolvida: boolean; devido: number; motivo: MotivoDoZero | null } | null;
}): { ok: true; tipo: "devolucao_integral" | "desconto"; valor: number } | { ok: false; error: string } {
  if (!(STATUS_CONTRATO_ENCERRADO as readonly string[]).includes(e.statusContrato)) return { ok: false, error: "A devolução é registrada quando a locação termina." };
  if (!(e.caucaoTotal > 0)) return { ok: false, error: "Não há caução confirmada neste contrato." };
  const itens = e.regimeDosItens ?? null;
  if (itens) {
    // O texto do lote 30 (3): uma devolução de cada vez.
    if (itens.aguardando) return { ok: false, error: "Já há uma devolução aguardando a confirmação do morador. Registre a próxima depois da resposta dele." };
    if (itens.devolvida) return { ok: false, error: "A devolução deste contrato já foi registrada." };
  } else if (e.jaTemAcerto) return { ok: false, error: "A devolução deste contrato já foi registrada." };
  if (itens && !(itens.devido > 0)) return { ok: false, error: msgSemValorADevolver(MOTIVOS_DO_ZERO[itens.motivo ?? "completo"]) };
  const valor = itens ? Math.round(itens.devido * 100) / 100 : Math.round(Number(e.valorDevolvido) * 100) / 100;
  if (!itens && (!(valor >= 0) || valor > e.caucaoTotal)) return { ok: false, error: "O valor devolvido deve ficar entre R$ 0 e o total da caução." };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(e.dataDevolucao)) return { ok: false, error: "Informe a data da devolução." };
  if (!(MEIOS_DEVOLUCAO as readonly string[]).includes(e.meio)) return { ok: false, error: "Escolha como a caução foi devolvida." };
  return { ok: true, tipo: valor === e.caucaoTotal ? "devolucao_integral" : "desconto", valor };
}
