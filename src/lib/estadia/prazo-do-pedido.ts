/*
  E1453 — o prazo da estadia do lado de quem PEDE, imposto no servidor. PURO: "Pedir para morar" (requestLead), o
  calendário / Reservar (solicitarReserva) e a geração do contrato (registrarContrato) recusam com esta regra.
  • A estadia fica entre 30 dias e o teto vigente (180; 90 com a trava FAIXA_91_180 desligada), como na tela.
  • E nunca abaixo do mínimo próprio do imóvel (min_period_days) nem acima do máximo próprio (max_period_days), lidos
    como na tela do anúncio: mínimo vazio = 30, máximo vazio = o teto, os dois dentro dos 30 ao teto, o máximo nunca
    abaixo do mínimo. A MESMA leitura serve a tela (validarReserva, em availability.ts) — a paridade vale com a trava
    FAIXA_91_180 ligada e desligada.
*/
import { DIAS_MIN_ESTADIA, diasMaxEstadiaVigente } from "../estadia-em-dias.ts";

const ISO_DIA = /^\d{4}-\d{2}-\d{2}$/;

/** O mínimo próprio do imóvel em dias, como a tela o lê: vazio = 30; sempre dentro dos 30 ao teto vigente. */
export function minimoDoImovel(minPeriodDays: unknown, teto: number = diasMaxEstadiaVigente()): number {
  return Math.min(teto, Math.max(DIAS_MIN_ESTADIA, Math.round(Number(minPeriodDays)) || DIAS_MIN_ESTADIA));
}

/** O máximo próprio do imóvel em dias, como a tela o lê: vazio = o teto; nunca abaixo do mínimo nem acima do teto. */
export function maximoDoImovel(maxPeriodDays: unknown, minimo: number, teto: number = diasMaxEstadiaVigente()): number {
  return Math.min(teto, Math.max(minimo, Math.round(Number(maxPeriodDays)) || teto));
}

/** Dias entre a entrada e a saída (ISO yyyy-mm-dd, sem fuso); null se alguma não for uma data real. */
export function diasDoPeriodo(entradaISO: unknown, saidaISO: unknown): number | null {
  const a = String(entradaISO ?? "").trim();
  const b = String(saidaISO ?? "").trim();
  if (!ISO_DIA.test(a) || !ISO_DIA.test(b)) return null;
  const ta = Date.parse(`${a}T12:00:00Z`);
  const tb = Date.parse(`${b}T12:00:00Z`);
  // Date.parse aceita "2027-02-30" (vira 02/03): a data só vale se voltar igual.
  if (!Number.isFinite(ta) || !Number.isFinite(tb)) return null;
  if (new Date(ta).toISOString().slice(0, 10) !== a || new Date(tb).toISOString().slice(0, 10) !== b) return null;
  return Math.round((tb - ta) / 86_400_000);
}

export const MSG_PERIODO_SEM_DATAS = "As datas de entrada e de saída não são válidas. Escolha de novo no calendário.";

/** O erro do período pedido (entrada → saída) para este imóvel, ou null. */
export function erroPrazoDoPedido(e: { dias: number | null; minPeriodDays: unknown; maxPeriodDays?: unknown; teto?: number }): string | null {
  const teto = e.teto ?? diasMaxEstadiaVigente();
  const dias = e.dias;
  if (dias == null || !Number.isInteger(dias) || dias <= 0) return MSG_PERIODO_SEM_DATAS;
  const ajuste = `Este período tem ${dias} dias; ajuste a entrada ou a saída.`;
  if (dias < DIAS_MIN_ESTADIA || dias > teto) return `A estadia tem de ficar entre ${DIAS_MIN_ESTADIA} e ${teto} dias. ${ajuste}`;
  const minimo = minimoDoImovel(e.minPeriodDays, teto);
  if (dias < minimo) return `Estadia mínima de ${minimo} dias neste imóvel. ${ajuste}`;
  const maximo = maximoDoImovel(e.maxPeriodDays, minimo, teto);
  if (dias > maximo) return `Estadia máxima de ${maximo} dias neste imóvel. ${ajuste}`;
  return null;
}

/** O erro do prazo do CONTRATO frente ao mínimo e ao máximo próprios do imóvel, ou null (os 30 ao teto já se conferem antes). */
export function erroLimitesDoContrato(
  dias: number,
  minPeriodDays: unknown,
  maxPeriodDays: unknown,
  teto: number = diasMaxEstadiaVigente(),
): string | null {
  const minimo = minimoDoImovel(minPeriodDays, teto);
  if (dias < minimo) return `O prazo do contrato (${dias} dias) fica abaixo da estadia mínima deste imóvel (${minimo} dias).`;
  const maximo = maximoDoImovel(maxPeriodDays, minimo, teto);
  if (dias > maximo) return `O prazo do contrato (${dias} dias) passa da estadia máxima deste imóvel (${maximo} dias).`;
  return null;
}
