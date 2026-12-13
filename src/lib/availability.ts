/*
  Disponibilidade do imóvel — regras PURAS e testáveis (sem imports @/).

  Base do calendário visual da página do imóvel (estilo FurnishedFinder).
  Trabalha com datas ISO (yyyy-mm-dd) e é determinística — o componente resolve
  "hoje" e passa como início efetivo quando o anúncio não tem data de início.
*/
import { diasMaxEstadiaVigente } from "./estadia-em-dias.ts";
import { maximoDoImovel, minimoDoImovel } from "./estadia/prazo-do-pedido.ts";

/**
 * ms de uma data ISO (yyyy-mm-dd) à meia-noite UTC. E1318: nunca à meia-noite LOCAL do processo — num servidor em
 * New York ou Lisboa, o dia da mudança de hora tem 23 ou 25 h, e somar 86 400 000 ms repetia ou saltava um dia.
 */
function t(iso: string): number {
  return Date.parse(`${iso}T00:00:00Z`);
}

/**
 * Um dia está DISPONÍVEL se cai em [fromISO, untilISO]. Sem `untilISO`, a janela
 * é aberta (disponível de `fromISO` em diante). Bordas incluídas.
 */
export function diaDisponivel(diaISO: string, fromISO: string, untilISO?: string | null): boolean {
  const dia = t(diaISO);
  const from = t(fromISO);
  const until = untilISO ? t(untilISO) : Number.POSITIVE_INFINITY;
  return dia >= from && dia <= until;
}

export type EstadoDia = "disponivel" | "passado" | "indisponivel";

/**
 * Como o dia aparece no calendário (ordem dd15064d, D11): "passado" fica só
 * esmaecido; "indisponivel" (fora da janela do anúncio ou fechado pelo dono) vem
 * riscado e com fundo próprio, para não parecer um dia que já passou.
 */
export function estadoDiaCalendario(
  diaISO: string,
  opcoes: { fromISO: string; untilISO?: string | null; bloqueados?: ReadonlySet<string>; hojeISO?: string | null },
): EstadoDia {
  if (opcoes.hojeISO && diaISO < opcoes.hojeISO) return "passado";
  if (!diaDisponivel(diaISO, opcoes.fromISO, opcoes.untilISO) || opcoes.bloqueados?.has(diaISO)) return "indisponivel";
  return "disponivel";
}

/** Início efetivo do calendário: a data do anúncio, ou "hoje" se não houver. */
export function inicioEfetivo(fromISO: string | null | undefined, hojeISO: string): string {
  return fromISO && fromISO.length >= 10 ? fromISO.slice(0, 10) : hojeISO;
}

export interface MesRef {
  year: number;
  month: number; // 0..11
}

/** Os `n` meses do calendário a partir do mês da data âncora (ISO). */
export function mesesCalendario(anchorISO: string, n = 3): MesRef[] {
  const y = Number(anchorISO.slice(0, 4));
  const m = Number(anchorISO.slice(5, 7)) - 1;
  return Array.from({ length: n }, (_, i) => {
    const total = m + i;
    return { year: y + Math.floor(total / 12), month: ((total % 12) + 12) % 12 };
  });
}

/** Texto "de N a M dias" da estadia: os limites que o Reservar e o servidor aplicam (E1453), com o teto em vigor. */
export function estadiaLabel(min?: number | null, max?: number | null, faixa91a180Ativa?: boolean): string {
  const teto = diasMaxEstadiaVigente(faixa91a180Ativa);
  const mn = minimoDoImovel(min, teto);
  return `${mn} a ${maximoDoImovel(max, mn, teto)} dias`;
}

/** Nº de dias entre duas datas ISO (checkOut − checkIn). Negativo se invertido. */
export function diasEntre(aISO: string, bISO: string): number {
  return Math.round((t(bISO) - t(aISO)) / 86400000);
}

/** Soma `n` dias a uma data ISO (yyyy-mm-dd), sem fuso. */
export function addDias(iso: string, n: number): string {
  const d = new Date(t(iso) + n * 86400000);
  return d.toISOString().slice(0, 10);
}

export interface Bloqueio {
  inicio: string; // ISO
  fim: string; // ISO (inclusive)
}

/** Expande intervalos bloqueados em uma lista de dias ISO (inclusive). */
export function expandirBloqueios(ranges: Bloqueio[], limiteDias = 400): string[] {
  const dias: string[] = [];
  for (const r of ranges) {
    if (!r?.inicio || !r?.fim) continue;
    let d = r.inicio.slice(0, 10);
    const fim = r.fim.slice(0, 10);
    let guard = 0;
    while (t(d) <= t(fim) && guard < limiteDias) {
      dias.push(d);
      d = addDias(d, 1);
      guard += 1;
    }
  }
  return dias;
}

export interface ReservaInput {
  checkIn: string; // ISO
  checkOut: string; // ISO
  fromISO: string; // início efetivo da disponibilidade
  untilISO?: string | null;
  minDias?: number | null;
  maxDias?: number | null;
  bloqueados?: string[]; // dias ISO fechados pelo proprietário
  /** E1453: a trava FAIXA_91_180 (padrão: a do ambiente). Desligada, o teto é 90 — o mesmo do servidor. */
  faixa91a180Ativa?: boolean;
}

export interface ReservaResultado {
  ok: boolean;
  dias: number;
  motivo?: string;
}

/** A estadia mínima do anúncio em dias (padrão 30 quando o cadastro não define). */
export function estadiaMinimaDias(minDias?: number | null): number {
  return minDias && minDias > 0 ? minDias : 30;
}

/**
 * E725: a duração escolhida está ABAIXO da estadia mínima? Então a estadia é inválida: não se calcula nem se exibe total
 * (só o aviso "Estadia mínima de N dias"). Sem duração (null/0), não há o que avisar.
 */
export function abaixoDaEstadiaMinima(dias: number | null | undefined, minDias?: number | null): boolean {
  return dias != null && dias > 0 && dias < estadiaMinimaDias(minDias);
}

/**
 * Valida uma tentativa de reserva contra a janela de disponibilidade, a estadia
 * mínima/máxima e os dias bloqueados. Retorna o nº de dias e, se inválida, o
 * motivo em texto (pronto para exibir).
 */
export function validarReserva(i: ReservaInput): ReservaResultado {
  // E1453: o mínimo e o máximo lidos pela MESMA regra do servidor (prazo-do-pedido), com o teto em vigor — nunca 180 fixo.
  const teto = diasMaxEstadiaVigente(i.faixa91a180Ativa);
  const min = minimoDoImovel(i.minDias, teto);
  const max = maximoDoImovel(i.maxDias, min, teto);
  const dias = diasEntre(i.checkIn, i.checkOut);

  if (dias <= 0) return { ok: false, dias, motivo: "A saída deve ser depois da entrada." };
  if (t(i.checkIn) < t(i.fromISO))
    return { ok: false, dias, motivo: "A entrada é antes do início da disponibilidade." };
  if (i.untilISO && t(i.checkOut) > t(i.untilISO))
    return { ok: false, dias, motivo: "A saída passa do fim da disponibilidade." };
  if (dias < min) return { ok: false, dias, motivo: `Estadia mínima de ${min} dias.` };
  if (dias > max) return { ok: false, dias, motivo: `Estadia máxima de ${max} dias.` };

  const bloq = new Set(i.bloqueados ?? []);
  if (bloq.size > 0) {
    // Checa cada noite [checkIn, checkOut).
    for (let d = i.checkIn; t(d) < t(i.checkOut); d = addDias(d, 1)) {
      if (bloq.has(d)) return { ok: false, dias, motivo: "Há dias indisponíveis no período." };
    }
  }
  return { ok: true, dias };
}
