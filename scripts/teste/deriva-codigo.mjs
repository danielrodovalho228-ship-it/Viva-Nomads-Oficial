#!/usr/bin/env node
/*
  E1281 (ORDENS-DUET 1620 e 1621) — a deriva do código de acesso: o comprimento do código (mailer_otp_length) do Auth
  de cada projeto, lido pela API de gestão do Supabase, contra a constante da casa (TAMANHO_CODIGO). Nasceu do E1280:
  o projeto de testes gerava 8 dígitos e só se viu ao vivo.
    - testes: TESTE_SUPABASE_URL + TESTE_SUPABASE_ACCESS_TOKEN (os do semear-teste.yml);
    - produção: PRODUCAO_SUPABASE_HOST (a variável do repositório, <ref>.supabase.co ou db.<ref>.supabase.co — E1290) + SUPABASE_ACCESS_TOKEN (o da
      Action dos e-mails de conta). Nenhuma credencial nova; nunca o banco de produção.
  Só LÊ: um GET à config de Auth. Nunca imprime o token.
  Desvio em produção = alerta CRÍTICO, só uma linha de registo (::error title=CRÍTICO…), no máximo 1 por hora: se uma
  corrida da deriva da última hora já falhou neste passo, a linha crítica cala-se (fica um aviso) e a corrida sai
  vermelha na mesma. Sem conseguir ler as corridas, alerta (a falha é para o lado de alertar).

  Uso: node scripts/teste/deriva-codigo.mjs teste|producao   (sai com 1 e nomeia o desvio)
*/
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { TAMANHO_CODIGO } from "../../src/lib/seguranca/codigo-acesso.ts";
import { refDoProjeto } from "./auth-teste.mjs";
import { refDoAnfitriao } from "./guarda-anfitriao.mjs";

export const PASSO_PRODUCAO = "O código de acesso em produção";
const UMA_HORA_MS = 3_600_000;

/** O desvio do comprimento lido (null = certo). Só o número exacto conta. */
export function conferirComprimento(valor, ambiente) {
  if (valor === TAMANHO_CODIGO) return null;
  return `o código de acesso em ${ambiente} tem ${valor === undefined || valor === null ? "comprimento desconhecido" : JSON.stringify(valor)} dígitos; a casa usa ${TAMANHO_CODIGO} (TAMANHO_CODIGO)`;
}

/**
 * Lê o comprimento do código do projeto: um GET à config de Auth.
 * @param {{ ref: string, token: string, fetch?: (url: string, init?: { method?: string, headers?: Record<string, string>, body?: string }) => Promise<{ ok: boolean, status: number, json: () => Promise<unknown> }> }} p
 * @returns {Promise<{ comprimento: unknown, erro: string | null }>}
 */
export async function lerComprimento({ ref, token, fetch: buscar = fetch }) {
  try {
    const r = await buscar(`https://api.supabase.com/v1/projects/${ref}/config/auth`, { method: "GET", headers: { Authorization: `Bearer ${token}` } });
    if (!r.ok) return { comprimento: null, erro: `a API de gestão recusou a leitura (${r.status})` };
    const config = await r.json().catch(() => null);
    return { comprimento: config?.mailer_otp_length, erro: null };
  } catch (e) {
    return { comprimento: null, erro: `a API de gestão falhou: ${e instanceof Error ? e.message.split("\n")[0] : "erro"}` };
  }
}

/**
 * Puro: pode esta corrida dar a linha crítica? Não, se outra corrida da deriva criada na última hora já falhou no passo
 * de produção (os jobs dela lidos). Sem os jobs de uma corrida, ela não cala nada.
 */
export function alertaCriticoPermitido({ estaCorrida, corridas, jobs, agora }) {
  const limite = agora.getTime() - UMA_HORA_MS;
  return !corridas
    .filter((c) => Number(c.id) !== Number(estaCorrida))
    .filter((c) => Date.parse(c.created_at) >= limite && Date.parse(c.created_at) <= agora.getTime())
    .some((c) => (jobs[c.id] ?? jobs[String(c.id)] ?? []).some((j) => (j.steps ?? []).some((s) => s.name === PASSO_PRODUCAO && s.conclusion === "failure")));
}

function permitidoPelaApi() {
  const repo = process.env.GITHUB_REPOSITORY;
  const esta = Number(process.env.GITHUB_RUN_ID ?? 0);
  if (!repo || !process.env.GH_TOKEN) return true;
  try {
    const agora = new Date();
    const gh = (p) => JSON.parse(execFileSync("gh", ["api", p], { encoding: "utf8" }));
    const corridas = gh(`repos/${repo}/actions/workflows/deriva-teste.yml/runs?per_page=20`).workflow_runs ?? [];
    const recentes = corridas.filter((c) => Number(c.id) !== esta && Date.parse(c.created_at) >= agora.getTime() - UMA_HORA_MS);
    const jobs = {};
    for (const c of recentes) jobs[c.id] = gh(`repos/${repo}/actions/runs/${c.id}/jobs?per_page=100`).jobs ?? [];
    return alertaCriticoPermitido({ estaCorrida: esta, corridas, jobs, agora });
  } catch {
    return true;
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const ambiente = process.argv[2];
  const producao = ambiente === "producao";
  const erros = [];
  if (ambiente !== "teste" && ambiente !== "producao") erros.push("diga o ambiente: teste ou producao");
  const host = producao ? (process.env.PRODUCAO_SUPABASE_HOST ?? "").trim() : process.env.TESTE_SUPABASE_URL ?? "";
  // E1290: a referência do projeto de produção também da forma do anfitrião do banco ("db.<ref>.supabase.co").
  const ref = producao ? refDoAnfitriao(host) : refDoProjeto(host);
  const token = (producao ? process.env.SUPABASE_ACCESS_TOKEN : process.env.TESTE_SUPABASE_ACCESS_TOKEN) ?? "";
  if (!erros.length) {
    if (!ref) erros.push(producao ? "falta PRODUCAO_SUPABASE_HOST (a variável do repositório, <ref>.supabase.co)" : "TESTE_SUPABASE_URL não é um endereço <ref>.supabase.co");
    if (!token) erros.push(producao ? "falta SUPABASE_ACCESS_TOKEN" : "falta TESTE_SUPABASE_ACCESS_TOKEN");
  }
  const nome = producao ? "produção" : "testes";
  if (!erros.length) {
    const { comprimento, erro } = await lerComprimento({ ref, token });
    const desvio = erro ? `não consegui ler o código de acesso em ${nome}: ${erro}` : conferirComprimento(comprimento, nome);
    if (desvio) erros.push(desvio);
  }
  if (erros.length) {
    for (const e of erros) {
      if (producao && permitidoPelaApi()) console.log(`::error title=CRÍTICO — código de acesso em produção::${e}`);
      else if (producao) console.log(`::warning title=Código de acesso em produção (já alertado na última hora)::${e}`);
      else console.log(`::error title=Código de acesso em testes::${e}`);
    }
    process.exit(1);
  }
  console.log(`✓ o código de acesso em ${nome} tem ${TAMANHO_CODIGO} dígitos, como a casa`);
}
