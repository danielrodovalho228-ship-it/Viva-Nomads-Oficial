import crypto from "node:crypto";

/**
 * Calendário sincronizado (ordem 7f905568, parte 1: EXPORTAÇÃO). O dono cola o link .ics no
 * Airbnb/Booking/Vrbo e as datas ocupadas na Viva (contratos e bloqueios do dono) passam a bloquear lá. PURO (sem banco).
 * Privacidade: o evento é só "Ocupado" — nunca nome, contato ou valor do inquilino.
 * O link é secreto por imóvel: HMAC(imóvel) com segredo de servidor. E2411: o dono pode GERAR OUTRO — a versão do link
 * (calendario_exportacao, 0392) entra no HMAC e o link antigo deixa de responder. A versão 0 (sem linha) é o token de
 * sempre: os links já colados continuam a valer até o dono gerar outro.
 */

export interface Ocupacao {
  inicio: string; // AAAA-MM-DD
  fim: string; // AAAA-MM-DD (dia de saída; no iCal DTEND é exclusivo, então a noite do fim fica livre)
}

const DATA = /^\d{4}-\d{2}-\d{2}$/;

export function segredoCalendario(env: Record<string, string | undefined> = process.env): string {
  return env.CALENDARIO_SEGREDO || env.SUPABASE_SERVICE_ROLE_KEY || "";
}

export function tokenCalendario(propertyId: string, segredo: string, versao = 0): string | null {
  if (!propertyId || !segredo || !Number.isInteger(versao) || versao < 0) return null;
  const alvo = versao === 0 ? propertyId : `${propertyId}:v${versao}`;
  return crypto.createHmac("sha256", `calendario:${segredo}`).update(alvo).digest("hex").slice(0, 32);
}

export function tokenCalendarioValido(propertyId: string, token: unknown, segredo: string, versao = 0): boolean {
  const esperado = tokenCalendario(propertyId, segredo, versao);
  if (!esperado || typeof token !== "string" || token.length !== esperado.length) return false;
  return crypto.timingSafeEqual(Buffer.from(token), Buffer.from(esperado));
}

const compacta = (d: string) => d.replaceAll("-", "");

/** Dia seguinte (as faixas da ocupação são inclusivas no último dia; no iCal o fim é exclusivo). */
function diaSeguinte(d: string): string {
  const t = new Date(`${d}T12:00:00Z`);
  t.setUTCDate(t.getUTCDate() + 1);
  return t.toISOString().slice(0, 10);
}

/**
 * O que a exportação publica: as faixas da leitura ÚNICA da ocupação (E1298, lerOcupacao com `semImportados`), todas
 * com o fim INCLUSIVO (a última noite ocupada do contrato; o último dia bloqueado pelo dono). No iCal o DTEND é
 * exclusivo → fim + 1. O bloqueio importado já vem fora da leitura: o calendário de outro site não volta para ele.
 */
export function ocupacoesParaIcs(faixas: { inicio: string; fim: string }[]): Ocupacao[] {
  return faixas
    .filter((f) => DATA.test(f.inicio) && DATA.test(f.fim) && f.fim >= f.inicio)
    .map((f) => ({ inicio: f.inicio, fim: diaSeguinte(f.fim) }))
    .sort((a, b) => a.inicio.localeCompare(b.inicio));
}

/** Link de exportação que o dono cola no Airbnb/Booking; null sem segredo de servidor. */
export function urlExportacaoCalendario(siteUrl: string, propertyId: string, segredo: string, versao = 0): string | null {
  const t = tokenCalendario(propertyId, segredo, versao);
  return t ? `${siteUrl.replace(/\/$/, "")}/api/calendario/${propertyId}/${t}.ics` : null;
}

/** Gera o .ics. Ocupações inválidas (data mal formada ou fim antes do início) são ignoradas. */
export function gerarIcs(propertyId: string, ocupacoes: Ocupacao[], agora: Date): string {
  const carimbo = agora.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  const linhas = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Viva Nomads//Calendario//PT",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
  ];
  for (const o of ocupacoes) {
    if (!DATA.test(o.inicio) || !DATA.test(o.fim) || o.fim <= o.inicio) continue;
    linhas.push(
      "BEGIN:VEVENT",
      `UID:${propertyId}-${compacta(o.inicio)}-${compacta(o.fim)}@vivanomads.com.br`,
      `DTSTAMP:${carimbo}`,
      `DTSTART;VALUE=DATE:${compacta(o.inicio)}`,
      `DTEND;VALUE=DATE:${compacta(o.fim)}`,
      "SUMMARY:Ocupado",
      "TRANSP:OPAQUE",
      "END:VEVENT",
    );
  }
  linhas.push("END:VCALENDAR");
  return linhas.join("\r\n") + "\r\n";
}
