#!/usr/bin/env node
/*
  E1271 PR 3 (peça 2) — a agenda das rotinas no ambiente de testes (ESPEC-E1271 v2, P3.5, D6). As rotinas do
  vercel.json (17 das 18: a vigia da suíte só corre em produção, ORDEM-2054), chamadas no site de testes pelo rotinas-teste.yml com TESTE_CRON_SECRET, a horas parecidas com as de
  produção mas em minutos fora dos picos (nunca :00 nem :30). À mão: a rotina e um `agora` (ISO) — as seis rotinas que
  não lêem `?agora=` só correm na hora real, e o `agora` para elas é recusado, nomeando-as.

  Uso: TESTE_CRON_SECRET=… [TESTE_VERCEL_BYPASS=…] [AGENDA="<cron do evento>"] [ROTINA=…] [AGORA=…] node scripts/teste/rotinas.mjs
*/
import { fileURLToPath } from "node:url";

export const SITE_TESTE = "https://teste.vivanomads.com.br";

/** A agenda de testes (UTC), uma expressão por rotina do vercel.json. */
export const AGENDA_TESTE = {
  "resumo-pedidos": "7 11 * * *",
  atendimento: "11 10 * * *",
  "avisos-daniel": "13 22 * * *",
  "checkin-lembretes": "17 12 * * *",
  automacoes: "19 13 * * *",
  "prazos-conforto": "23 14 * * *",
  vistoria: "26 15 * * *",
  linkedin: "31 16 * * *",
  calendario: "37 17 * * *",
  "mensagens-programadas": "41 18 * * *",
  "caucao-prazos": "43 15 * * *",
  "cobranca-mensal": "47 14 * * *",
  "pre-aceitacao": "9 * * * *",
  "contratos-sem-taxa": "21 * * * *",
  "assinatura-entrada": "36 * * * *",
  "devolucao-caucao": "49 * * * *",
  "documentos-pagamentos": "53 10 * * *",
  // E1387 F2 (0422): a limpeza da vistoria guiada (em produção a cada 15 min); no ambiente de testes, de hora a hora.
  "vistoria-guiada-pendentes": "14 * * * *",
};

/**
 * ORDEM-DUET-2054: as rotinas do vercel.json que NÃO correm no ambiente de testes. A vigia da suíte só faz sentido em
 * produção (lá vive o GITHUB_WATCHDOG_TOKEN); no ambiente de testes falhava sempre por falta dele.
 */
export const FORA_DA_AGENDA_TESTE = ["vigia-suite"];

/**
 * As seis rotinas da agenda que não lêem `?agora=` (só correm na hora real). E1387 F2: a vistoria-guiada-pendentes
 * apaga arquivos e linhas; nunca corre com uma hora simulada (um `agora` no futuro apagaria envios ainda no prazo).
 */
export const SEM_AGORA = ["atendimento", "automacoes", "avisos-daniel", "checkin-lembretes", "resumo-pedidos", "vistoria-guiada-pendentes"];

/** As recusas de um disparo (vazio = pode chamar). */
export function validarDisparo({ rotina, agora }) {
  const erros = [];
  if (FORA_DA_AGENDA_TESTE.includes(rotina)) erros.push(`a rotina ${rotina} só corre em produção, não no ambiente de testes`);
  else if (!(rotina in AGENDA_TESTE)) erros.push(`a rotina "${rotina}" não existe no vercel.json`);
  if (agora) {
    if (!Number.isFinite(Date.parse(agora))) erros.push(`o agora "${agora}" não é uma data ISO`);
    if (SEM_AGORA.includes(rotina)) erros.push(`a rotina ${rotina} não lê ?agora= e só corre na hora real: tire o agora`);
  }
  return erros;
}

/** As rotinas a chamar: a pedida à mão, ou as que têm a expressão do evento agendado. */
export function rotinasDoDisparo({ agenda, rotina }) {
  if (rotina) return [rotina];
  return Object.entries(AGENDA_TESTE)
    .filter(([, cron]) => cron === agenda)
    .map(([r]) => r);
}

/**
 * Chama uma rotina no site de testes. Devolve as falhas (vazio = 200).
 * @param {{ rotina: string, agora: string, segredo: string, bypass?: string, fetch?: (url: string, init?: { headers?: Record<string, string> }) => Promise<Response> }} p
 */
export async function chamarRotina({ rotina, agora, segredo, bypass, fetch: buscar = fetch }) {
  if (!segredo) return ["falta TESTE_CRON_SECRET"];
  const url = `${SITE_TESTE}/api/cron/${rotina}${agora ? `?agora=${encodeURIComponent(agora)}` : ""}`;
  const headers = { Authorization: `Bearer ${segredo}`, ...(bypass ? { "x-vercel-protection-bypass": bypass } : {}) };
  try {
    const r = await buscar(url, { headers });
    return r.status === 200 ? [] : [`a rotina ${rotina} respondeu ${r.status}`];
  } catch (e) {
    return [`a rotina ${rotina} falhou: ${e instanceof Error ? e.message.split("\n")[0] : "erro"}`];
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const env = process.env;
  const rotinas = rotinasDoDisparo({ agenda: env.AGENDA ?? "", rotina: env.ROTINA ?? "" });
  const agora = env.AGORA ?? "";
  const recusas = rotinas.flatMap((rotina) => validarDisparo({ rotina, agora }));
  if (!rotinas.length) recusas.push(`nenhuma rotina para este disparo (agenda "${env.AGENDA ?? ""}")`);
  for (const r of recusas) console.error(`::error::rotinas: ${r}`);
  if (recusas.length) process.exit(1);
  const falhas = [];
  for (const rotina of rotinas) {
    const f = await chamarRotina({ rotina, agora, segredo: env.TESTE_CRON_SECRET ?? "", bypass: env.TESTE_VERCEL_BYPASS || undefined });
    if (!f.length) console.log(`✓ ${rotina}${agora ? ` (agora ${agora})` : ""}`);
    falhas.push(...f);
  }
  for (const f of falhas) console.error(`::error::rotinas: ${f}`);
  if (falhas.length) process.exit(1);
}
