/*
  Peça 25 / ORDEM-DUET-207 — guarda contra a corrida AGENDADA duplicada do laboratorio.yml.
  O agendador do GitHub atrasa 7–10 h todos os crons do repositório; com o disparo manual como procedimento (ORDEM-189), a
  agendada atrasada chegava horas depois e corria em paralelo com a manual, no mesmo commit, com o dobro dos jobs e duas
  linhas no histórico. Regra: uma corrida `schedule` termina coberta (verde, sem fatias, sem banco) se já houver outra
  corrida do laboratorio.yml na main, não cancelada, criada nas últimas JANELA_HORAS, QUE TENHA CORRIDO A SUÍTE. Manual e
  push nunca são barrados.
  E1278 (ORDENS-DUET 1613 e 1614): a janela passa de 6 h para 8,5 h (o disparo manual corre de 8 em 8 h; com 6 h, as
  agendadas que chegavam 6–8 h depois dele corriam em duplicado). Opção (a): só cobre a candidata cujo job "construir"
  não ficou saltado (correu ou está a correr) — uma corrida coberta não cobre a seguinte, e a cadeia silenciosa (o
  laboratório verde para sempre sem correr nada, se o disparo manual parar) não se forma. Sem os jobs da candidata lidos,
  ela não prova nada; se a leitura falhar, a agendada CORRE (a falha é para o lado de correr mais, nunca do silêncio).
  Uso no workflow (job `guarda`): node scripts/lab/guarda-duplicado.mjs  → escreve `coberta=true|false` em $GITHUB_OUTPUT.
*/
import { execFileSync } from "node:child_process";
import { appendFileSync } from "node:fs";

export const JANELA_HORAS = 8.5;
const PREFIXO_CONSTRUIR = "construir";

/** Puro. As corridas que PODEM cobrir esta: outras, não canceladas, criadas na janela; a mais nova primeiro. */
export function candidatas({ estaCorrida, corridas, agora }) {
  const limite = agora.getTime() - JANELA_HORAS * 3_600_000;
  return corridas
    .filter((c) => Number(c.id) !== Number(estaCorrida))
    .filter((c) => c.conclusion !== "cancelled")
    .filter((c) => Date.parse(c.created_at) >= limite && Date.parse(c.created_at) <= agora.getTime())
    .sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at));
}

/** Puro: a candidata correu a suíte? O job "construir" existe e não ficou saltado (a correr também conta). */
export function correuASuite(jobsDaCorrida) {
  if (!Array.isArray(jobsDaCorrida)) return false;
  const construir = jobsDaCorrida.find((j) => String(j.name ?? "").startsWith(PREFIXO_CONSTRUIR));
  return !!construir && construir.conclusion !== "skipped";
}

/**
 * Puro. `corridas`: as do laboratorio.yml na main (a API devolve as mais novas primeiro); inclui esta. `jobs`: os jobs
 * de cada candidata lida, por id. Cobre a candidata mais nova que correu a suíte.
 */
export function decidirGuarda({ evento, estaCorrida, corridas, agora, jobs = {} }) {
  if (evento !== "schedule") return { coberta: false, por: null };
  const outra = candidatas({ estaCorrida, corridas, agora }).find((c) => correuASuite(jobs[c.id] ?? jobs[String(c.id)]));
  return outra ? { coberta: true, por: Number(outra.id) } : { coberta: false, por: null };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const evento = process.env.GITHUB_EVENT_NAME ?? "";
  const estaCorrida = Number(process.env.GITHUB_RUN_ID ?? 0);
  let decisao = { coberta: false, por: null };
  if (evento === "schedule") {
    try {
      const repo = process.env.GITHUB_REPOSITORY;
      const agora = new Date();
      const json = execFileSync("gh", ["api", `repos/${repo}/actions/workflows/laboratorio.yml/runs?branch=main&per_page=30`], { encoding: "utf8" });
      const corridas = JSON.parse(json).workflow_runs ?? [];
      // E1278: os jobs de cada candidata (poucas: as da janela), para saber se correu a suíte.
      const jobs = {};
      for (const c of candidatas({ estaCorrida, corridas, agora })) {
        const lidos = execFileSync("gh", ["api", `repos/${repo}/actions/runs/${c.id}/jobs?per_page=100`], { encoding: "utf8" });
        jobs[c.id] = JSON.parse(lidos).jobs ?? [];
      }
      decisao = decidirGuarda({ evento, estaCorrida, corridas, agora, jobs });
    } catch (e) {
      // Sem conseguir ler as corridas ou os jobs, a agendada CORRE (nunca se perde uma rodada por falha da guarda).
      decisao = { coberta: false, por: null };
      console.log(`::warning title=Guarda do agendado::não consegui ler as corridas ou os jobs (${String(e?.message ?? e).slice(0, 200)}); a corrida segue.`);
    }
  }
  if (decisao.coberta) console.log(`::notice title=Agendada coberta::coberta pela corrida ${decisao.por} (nas últimas ${JANELA_HORAS} h, e correu a suíte): esta agendada não roda a suíte nem grava no banco.`);
  else console.log(`guarda: ${evento} — segue (nenhuma corrida da main que tenha corrido a suíte nas últimas ${JANELA_HORAS} h, ou evento que nunca é barrado).`);
  if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `coberta=${decisao.coberta}\npor=${decisao.por ?? ""}\n`);
}
