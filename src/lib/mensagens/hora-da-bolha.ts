/*
  E484 — a hora de envio em cada bolha da conversa, sempre no fuso de Brasília (servidor e navegador escrevem igual).
  Hoje: "14:05". Ontem: "Ontem, 14:05". Antes: "02/11, 14:05". Outro ano: "02/11/2025, 14:05". Sem data válida: null.
*/
const FUSO = "America/Sao_Paulo";

function partes(d: Date): { dia: string; mes: string; ano: string; hora: string; minuto: string } {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat("pt-BR", { timeZone: FUSO, day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", hourCycle: "h23" })
      .formatToParts(d)
      .map((x) => [x.type, x.value])
  );
  return { dia: p.day, mes: p.month, ano: p.year, hora: p.hour, minuto: p.minute };
}

export function horaDaBolha(iso: string | null | undefined, agora: Date = new Date()): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  const m = partes(d);
  const hhmm = `${m.hora}:${m.minuto}`;
  const hoje = partes(agora);
  if (m.dia === hoje.dia && m.mes === hoje.mes && m.ano === hoje.ano) return hhmm;
  const ontem = partes(new Date(agora.getTime() - 24 * 60 * 60 * 1000));
  if (m.dia === ontem.dia && m.mes === ontem.mes && m.ano === ontem.ano) return `Ontem, ${hhmm}`;
  return m.ano === hoje.ano ? `${m.dia}/${m.mes}, ${hhmm}` : `${m.dia}/${m.mes}/${m.ano}, ${hhmm}`;
}

/**
 * Mensagens, fatia 1 (telas 1 e 8): a hora curta da última mensagem, à direita de cada item da lista. Hoje: "9:12".
 * Ontem: "ontem". Nos 6 dias antes: o dia da semana ("seg"). Antes: "02/12". Outro ano: "02/11/2025". Sem data: null.
 */
const DIAS = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];
export function horaDaLista(iso: string | null | undefined, agora: Date = new Date()): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  const m = partes(d);
  const hoje = partes(agora);
  const mesmoDia = (a: ReturnType<typeof partes>, b: ReturnType<typeof partes>) => a.dia === b.dia && a.mes === b.mes && a.ano === b.ano;
  if (mesmoDia(m, hoje)) return `${Number(m.hora)}:${m.minuto}`;
  for (let n = 1; n <= 6; n++) {
    const antes = new Date(agora.getTime() - n * 24 * 60 * 60 * 1000);
    if (mesmoDia(m, partes(antes))) {
      if (n === 1) return "ontem";
      // O dia da semana da data de Brasília (dia, mês e ano já no fuso; o UTC só conta o calendário).
      return DIAS[new Date(Date.UTC(Number(m.ano), Number(m.mes) - 1, Number(m.dia))).getUTCDay()];
    }
  }
  return m.ano === hoje.ano ? `${m.dia}/${m.mes}` : `${m.dia}/${m.mes}/${m.ano}`;
}
