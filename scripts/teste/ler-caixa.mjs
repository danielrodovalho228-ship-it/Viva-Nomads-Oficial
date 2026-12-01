#!/usr/bin/env node
/*
  E1282 — o leitor da caixa do laboratório (ORDEM-DUET 1590). Imprime no registo da corrida o envio mais recente da
  caixa simulada do projeto de TESTES (o bucket privado lab-caixa, um JSON por envio, em <serviço>/<hora ISO>-<id>.json),
  com filtro opcional por destinatário (igual) e por assunto (contém). Só lê o bucket; nunca escreve nem apaga.
  A trava corre ANTES de qualquer ligação: o banco tem de ser o de TESTE_SUPABASE_URL e nunca o de produção
  (PRODUCAO_SUPABASE_HOST). Não imprime nenhum segredo: só o conteúdo da caixa.

  Uso (o workflow ler-caixa-teste.yml):
    TESTE_SUPABASE_URL=… TESTE_SUPABASE_SERVICE_ROLE_KEY=… PRODUCAO_SUPABASE_HOST=… \
    [LEITOR_PARA=e-mail] [LEITOR_ASSUNTO=texto] [LEITOR_QUANTIDADE=1..10] [LEITOR_SERVICO=email] \
    node scripts/teste/ler-caixa.mjs
*/
import { fileURLToPath } from "node:url";
import { mesmoAnfitriao, normalizarAnfitriao } from "./guarda-anfitriao.mjs";

export const BUCKET_CAIXA = "lab-caixa";
const PAGINA = 100;
const MAX_LIDOS = 300;

/** As recusas do leitor (vazio = pode correr). @param {Record<string, string | undefined>} env */
export function travaDoLeitor(env) {
  const erros = [];
  // A guarda de anfitrião da casa (guarda-anfitriao.mjs): os dois lados reduzidos ao nome, em qualquer forma.
  const teste = normalizarAnfitriao(env.TESTE_SUPABASE_URL ?? "");
  const producao = normalizarAnfitriao(env.PRODUCAO_SUPABASE_HOST);
  if (!teste) erros.push("falta TESTE_SUPABASE_URL (ou não é um endereço válido)");
  if (!producao) erros.push("falta PRODUCAO_SUPABASE_HOST: sem o host de produção para comparar, o leitor não corre");
  if (mesmoAnfitriao(env.TESTE_SUPABASE_URL, env.PRODUCAO_SUPABASE_HOST)) erros.push("TESTE_SUPABASE_URL aponta para o banco de produção: recusado");
  if (!env.TESTE_SUPABASE_SERVICE_ROLE_KEY) erros.push("falta TESTE_SUPABASE_SERVICE_ROLE_KEY");
  return erros;
}

const quantidadeValida = (q) => {
  const n = Math.trunc(Number(q));
  return Number.isFinite(n) && n >= 1 ? Math.min(n, 10) : 1;
};

/**
 * Os envios mais recentes da caixa, do mais novo para o mais velho, que passam no filtro.
 * @param {{ storage: any, servico?: string, para?: string, assunto?: string, quantidade?: number }} p
 * @returns {Promise<Record<string, unknown>[]>}
 */
export async function lerCaixa({ storage, servico = "email", para, assunto, quantidade = 1 }) {
  const quero = quantidadeValida(quantidade);
  const paraAlvo = String(para ?? "").trim().toLowerCase();
  const assuntoAlvo = String(assunto ?? "").trim().toLowerCase();
  const caixa = storage.from(BUCKET_CAIXA);
  const achados = [];
  for (let offset = 0; offset < MAX_LIDOS && achados.length < quero; offset += PAGINA) {
    const { data, error } = await caixa.list(servico, { limit: PAGINA, offset, sortBy: { column: "name", order: "desc" } });
    if (error) throw new Error(`ler a lista do ${BUCKET_CAIXA}/${servico}: ${error.message ?? error}`);
    const nomes = (data ?? []).map((a) => a.name).filter((n) => typeof n === "string" && n.endsWith(".json"));
    for (const nome of nomes) {
      const caminho = `${servico}/${nome}`;
      const { data: blob, error: e2 } = await caixa.download(caminho);
      if (e2) throw new Error(`ler ${BUCKET_CAIXA}/${caminho}: ${e2.message ?? e2}`);
      const texto = await blob.text();
      let envio;
      try {
        envio = JSON.parse(texto);
      } catch {
        if (!paraAlvo && !assuntoAlvo) achados.push({ caminho, bruto: texto });
        if (achados.length >= quero) break;
        continue;
      }
      if (paraAlvo && String(envio?.para ?? "").trim().toLowerCase() !== paraAlvo) continue;
      if (assuntoAlvo && !String(envio?.assunto ?? "").toLowerCase().includes(assuntoAlvo)) continue;
      achados.push({ caminho, ...envio });
      if (achados.length >= quero) break;
    }
    if ((data ?? []).length < PAGINA) break;
  }
  return achados;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const env = process.env;
  const erros = travaDoLeitor(env);
  for (const e of erros) console.error(`::error::leitor da caixa: ${e}`);
  if (erros.length) process.exit(1);
  try {
    const { createClient } = await import("@supabase/supabase-js");
    const admin = createClient(env.TESTE_SUPABASE_URL, env.TESTE_SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
    const filtro = { servico: env.LEITOR_SERVICO || "email", para: env.LEITOR_PARA || undefined, assunto: env.LEITOR_ASSUNTO || undefined, quantidade: env.LEITOR_QUANTIDADE || 1 };
    const envios = await lerCaixa({ storage: admin.storage, ...filtro });
    console.log(`filtro: ${JSON.stringify(filtro)}`);
    if (!envios.length) console.log(`nenhum envio na caixa (${BUCKET_CAIXA}/${filtro.servico}) com este filtro`);
    for (const e of envios) console.log(JSON.stringify(e, null, 2));
  } catch (e) {
    console.error(`::error::leitor da caixa: ${e instanceof Error ? e.message : e}`);
    process.exit(1);
  }
}
