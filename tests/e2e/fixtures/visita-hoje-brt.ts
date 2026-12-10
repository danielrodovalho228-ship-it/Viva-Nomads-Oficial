/*
  ORDEM-DUET-2246: a hora da visita semeada nas specs do avaliador, FIXA no dia de hoje em Brasília (15h00), em vez de
  relativa ao momento da corrida. Com "agora − 2 h", a corrida entre 00h00 e 02h00 de Brasília punha a visita no dia
  anterior e o painel ("Você tem N visitas hoje", contado por diaBRT) dizia que não havia visita hoje.
  Trava: src/lib/ci/t2219-semente-hora-fixa.test.ts.
*/
import { hojeEmBrasilia, instanteBRT } from "../../../src/lib/datas-brasilia.ts";

export const HORA_DA_VISITA_BRT = "15:00";

/** ISO de hoje às 15h00 de Brasília (o "hoje" do instante dado, no calendário de Brasília). */
export function visitaHojeBRT(agora: Date = new Date()): string {
  const t = instanteBRT(hojeEmBrasilia(agora), HORA_DA_VISITA_BRT);
  if (!t) throw new RangeError("visitaHojeBRT: data inválida");
  return t.toISOString();
}

/**
 * ORDEM-DUET-2247: regrava a hora da visita (hoje às 15h00 de Brasília) LOGO ANTES de abrir a tela e confere que o dia
 * de Brasília é o mesmo no início e no fim da abertura — a renderização ficou entre os dois, logo viu a visita "hoje".
 * Se a meia-noite passou no meio, regrava e abre outra vez (uma vez só: duas meias-noites seguidas é relógio avariado).
 */
export async function comVisitaDeHoje(
  regravar: (iso: string) => Promise<void>,
  abrir: () => Promise<void>,
  relogio: () => Date = () => new Date(),
): Promise<void> {
  for (let tentativa = 0; tentativa < 2; tentativa++) {
    const antes = relogio();
    await regravar(visitaHojeBRT(antes));
    await abrir();
    if (hojeEmBrasilia(relogio()) === hojeEmBrasilia(antes)) return;
  }
  throw new Error("comVisitaDeHoje: a meia-noite de Brasília passou durante as duas aberturas da tela");
}
