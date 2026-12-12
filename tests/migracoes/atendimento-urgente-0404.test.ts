/*
  Central da equipe, fatia 4c (mockup central-equipe-sequencia-completa, tela 13 "Prazos e prioridades"): "Marcar um item
  urgente pede o motivo e fica no registo." (cerca 4)
   - marcar_atendimento_urgente(autor, chamado, motivo, prazo da 1ª resposta, prazo de resolução): só o servidor; trava
     o chamado; já urgente (P1), nada muda (nem registo) e devolve null;
   - escreve "item_marcado_urgente" no registo (0396 exige o motivo) ANTES de mudar o chamado, com o rótulo do chamado;
   - grava o que o código gravava: P1, os prazos novos, atualizado_em e o evento de prioridade (com o motivo);
   - o aplicar leva a migração tal e qual; o rollback tira a função (o registo fica).
  Roda: node --test tests/migracoes/atendimento-urgente-0404.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";

const MIG = "supabase/migrations/0404_atendimento_urgente_central.sql";
const APLICAR = "supabase/producao/aplicar-0404.sql";
const ROLLBACK = "supabase/producao/rollback/0404_rollback.sql";
const SINAL = "public.marcar_atendimento_urgente(p_autor uuid, p_chamado uuid, p_motivo text, p_prazo_primeira timestamptz, p_prazo_resolucao timestamptz)";
const TIPOS = "uuid, uuid, text, timestamptz, timestamptz";
const ler = (p: string) => {
  assert.ok(existsSync(p), `falta ${p}`);
  return readFileSync(p, "utf8");
};
const semComentarios = (t: string) => t.split("\n").filter((l) => !/^\s*--/.test(l)).join("\n").trim();
function funcao(arquivo = MIG) {
  const sql = semComentarios(ler(arquivo));
  const i = sql.indexOf(`create or replace function ${SINAL}`);
  assert.ok(i >= 0, "achei a função");
  const abre = sql.indexOf("$f$", i);
  const fecha = sql.indexOf("$f$", abre + 3);
  return { sql, cabeca: sql.slice(i, abre), corpo: sql.slice(abre + 3, fecha) };
}

test("só o servidor executa", () => {
  const { sql, cabeca } = funcao();
  assert.match(cabeca, /returns bigint/);
  assert.match(cabeca, /security definer set search_path = public/);
  assert.match(sql, new RegExp(`revoke all on function public\\.marcar_atendimento_urgente\\(${TIPOS}\\) from public, anon, authenticated;`));
  assert.match(sql, new RegExp(`grant execute on function public\\.marcar_atendimento_urgente\\(${TIPOS}\\) to service_role;`));
});

test("trava o chamado; já urgente, nada muda", () => {
  const { corpo } = funcao();
  assert.match(corpo, /from public\.chamados c\s+where c\.id = p_chamado\s+for update;/);
  assert.match(corpo, /if not found then\s+raise exception 'chamado não encontrado' using errcode = 'P0002';/);
  assert.match(corpo, /if r\.prioridade = 'p1' then\s+return null;\s+end if;/);
});

test("o registo com o motivo antes da mudança; P1, os prazos e o evento com o motivo", () => {
  const { corpo } = funcao();
  const registo = corpo.search(/public\.registar_acao_equipe\(\s*p_autor,\s*'item_marcado_urgente',\s*'atendimento',\s*p_chamado::text,\s*left\('Chamado ' \|\| r\.numero_publico \|\| ' · ' \|\| coalesce\(nullif\(btrim\(r\.assunto\), ''\), 'sem assunto'\), 160\),\s*p_motivo\)/);
  const muda = corpo.indexOf("update public.chamados");
  assert.ok(registo >= 0, "chama o registo com o motivo");
  assert.ok(muda > registo, "o registo vem antes da mudança");
  assert.match(corpo.slice(muda), /set prioridade = 'p1',\s+prazo_primeira_resposta = p_prazo_primeira,\s+prazo_resolucao = p_prazo_resolucao,\s+atualizado_em = now\(\)\s+where id = p_chamado;/);
  assert.match(corpo, /insert into public\.chamado_eventos \(chamado_id, ator_tipo, ator_id, acao, de, para, detalhe\)\s+values \(p_chamado, 'admin', p_autor, 'prioridade', r\.prioridade, 'p1', left\(btrim\(p_motivo\), 500\)\);/);
  assert.match(corpo, /return v_registo;/);
  assert.doesNotMatch(corpo, /conversations|messages/, "só a tabela dos chamados");
});

test("o aplicar leva a migração tal e qual; o rollback tira a função e deixa o registo", () => {
  const a = ler(APLICAR);
  assert.match(a, /^begin;$/m);
  assert.match(a, /^commit;$/m);
  assert.equal(funcao(APLICAR).corpo, funcao().corpo);
  assert.match(a, /select '20261212000404', '0404_atendimento_urgente_central'\s+where not exists \(select 1 from supabase_migrations\.schema_migrations where version = '20261212000404'\);/);
  const r = ler(ROLLBACK);
  assert.match(r, new RegExp(`drop function if exists public\\.marcar_atendimento_urgente\\(${TIPOS}\\);`));
  assert.match(r, /delete from supabase_migrations\.schema_migrations where version = '20261212000404';/);
  assert.doesNotMatch(semComentarios(r), /registo_acoes_equipe/);
});
