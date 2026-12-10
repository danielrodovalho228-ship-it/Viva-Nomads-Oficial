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
