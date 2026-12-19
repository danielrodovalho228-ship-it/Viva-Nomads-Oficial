/*
  Roda: node --test --experimental-strip-types tests/migracoes/notas-conduta-publicas-0424.test.ts
  §83 (decisão do coordenador, 19/12/2026; falha B: um número de reputação público que engana). As duas funções públicas
  do avaliador (avaliadores_publicos, 0351; avaliador_perfil_publico, 0349) passam a expor o número de NOTAS de conduta
  publicadas dos proprietários (notas_conduta), as mesmas linhas de que a nota_conduta já faz a média. Assim a regra
  «a média só com 5 ou mais notas» conta a mesma coisa de que faz a média. Só redefine as duas funções (uma coluna nova,
  no fim); os dados não mudam. A prova executada (a 0424 corrida no banco do laboratório) é a t2532, no lab-critico.
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";

const sql = (s: string) => s.replace(/--[^\n]*/g, "");
const MIG = "supabase/migrations/0424_notas_conduta_publicas_avaliador.sql";
const APLICAR = "supabase/producao/aplicar-0424.sql";
const ROLLBACK = "supabase/producao/rollback/0424_rollback.sql";

const RETORNO_LISTA_NOVO =
  /returns table \(numero_credenciado text, nome_curto text, cidade text, avaliacoes_feitas integer, nota_conduta numeric, teste boolean, notas_conduta integer\)/;
const RETORNO_PERFIL_NOVO =
  /returns table \(numero text, nome_publico text, cidade text, selo text, avaliacoes_feitas integer, nota_conduta numeric, notas_conduta integer\)/;
const RETORNO_LISTA_BASE =
  /returns table \(numero_credenciado text, nome_curto text, cidade text, avaliacoes_feitas integer, nota_conduta numeric, teste boolean\)\n/;
const RETORNO_PERFIL_BASE =
  /returns table \(numero text, nome_publico text, cidade text, selo text, avaliacoes_feitas integer, nota_conduta numeric\)\n/;
// A contagem lê as MESMAS linhas da média: autor "dono", só as publicadas, do mesmo avaliador.
const CONTA_LISTA =
  /\(select count\(\*\)::integer from public\.vistoria_conduta k\s+where k\.avaliador_id = c\.id and k\.autor = 'dono' and k\.publicada_em is not null\)/;
const MEDIA_LISTA =
  /\(select round\(avg\(\(k\.pontualidade \+ k\.cordialidade \+ k\.cuidado\) \/ 3\.0\), 1\) from public\.vistoria_conduta k\s+where k\.avaliador_id = c\.id and k\.autor = 'dono' and k\.publicada_em is not null\)/;
const CONTA_PERFIL =
  /\(select count\(\*\)::integer from public\.vistoria_conduta k\s+where k\.avaliador_id = p\.credenciamento_id and k\.autor = 'dono' and k\.publicada_em is not null\)/;
const MEDIA_PERFIL =
  /\(select round\(avg\(\(k\.pontualidade \+ k\.cordialidade \+ k\.cuidado\) \/ 3\.0\), 1\) from public\.vistoria_conduta k\s+where k\.avaliador_id = p\.credenciamento_id and k\.autor = 'dono' and k\.publicada_em is not null\)/;

function confereCorpoNovo(texto: string, onde: string) {
  const s = sql(texto);
  // O tipo de retorno muda: o Postgres não deixa o create or replace mudá-lo; a função cai e volta.
  assert.match(s, /drop function if exists public\.avaliadores_publicos\(\);/, `${onde}: cai a lista`);
  assert.match(s, /drop function if exists public\.avaliador_perfil_publico\(text\);/, `${onde}: cai o perfil`);
  assert.match(s, RETORNO_LISTA_NOVO, `${onde}: a lista expõe notas_conduta, no fim`);
  assert.match(s, RETORNO_PERFIL_NOVO, `${onde}: o perfil expõe notas_conduta, no fim`);
  assert.match(s, CONTA_LISTA, `${onde}: a lista conta as notas da média`);
  assert.match(s, MEDIA_LISTA, `${onde}: a média da lista não muda`);
  assert.match(s, CONTA_PERFIL, `${onde}: o perfil conta as notas da média`);
  assert.match(s, MEDIA_PERFIL, `${onde}: a média do perfil não muda`);
  // As permissões de antes, iguais.
  assert.match(s, /revoke all on function public\.avaliadores_publicos\(\) from public, anon, authenticated;/);
  assert.match(s, /grant execute on function public\.avaliadores_publicos\(\) to anon, authenticated, service_role;/);
  assert.match(s, /revoke all on function public\.avaliador_perfil_publico\(text\) from public, anon, authenticated;/);
  assert.match(s, /grant execute on function public\.avaliador_perfil_publico\(text\) to anon, authenticated;/);
  // A contagem dos laudos e o nome (E1084) continuam os de antes.
  assert.match(s, /\(select count\(\*\)::integer from public\.vistoria_pedidos v where v\.avaliador_id = c\.id and v\.status = 'laudo_emitido' and not v\.teste\)/);
  assert.match(s, /regexp_replace\(btrim\(pf\.full_name\), '\^\(\\\[\[\^\\\]\]\*\\\]\\s\*\)\+', ''\)/);
  assert.doesNotMatch(s, /\b(insert into public|update public|delete from public|alter table)\b/i, `${onde}: só as funções, nenhum dado`);
}

test("0424: as duas funções públicas expõem notas_conduta (as notas da média), sem mexer no resto", () => {
  confereCorpoNovo(readFileSync(MIG, "utf8"), "migração");
});

test("aplicar-0424: o mesmo corpo, numa transação curta, e regista-se com o nome da migração", () => {
  const a = readFileSync(APLICAR, "utf8");
  assert.match(sql(a).trim(), /^begin;[\s\S]*commit;$/);
  assert.match(a, /set local lock_timeout = '5s';/);
  confereCorpoNovo(a, "aplicar");
  assert.match(a, /insert into supabase_migrations\.schema_migrations \(version, name\)\s+select '20261219000424', '0424_notas_conduta_publicas_avaliador'\s+where not exists \(select 1 from supabase_migrations\.schema_migrations where version = '20261219000424'\);/);
});

test("rollback da 0424: as duas funções voltam ao retorno da base (sem notas_conduta) e o registo sai", () => {
  assert.ok(existsSync(ROLLBACK));
  const r = sql(readFileSync(ROLLBACK, "utf8"));
  assert.match(r.trim(), /^begin;[\s\S]*commit;$/);
  assert.match(r, /drop function if exists public\.avaliadores_publicos\(\);/);
  assert.match(r, /drop function if exists public\.avaliador_perfil_publico\(text\);/);
  assert.match(r, RETORNO_LISTA_BASE);
  assert.match(r, RETORNO_PERFIL_BASE);
  assert.doesNotMatch(r, /notas_conduta/);
  assert.match(r, /grant execute on function public\.avaliadores_publicos\(\) to anon, authenticated, service_role;/);
  assert.match(r, /grant execute on function public\.avaliador_perfil_publico\(text\) to anon, authenticated;/);
  assert.match(r, /delete from supabase_migrations\.schema_migrations where version = '20261219000424';/);
});

test("a prova executada corre no portão: a t2532 lê notas_conduta das duas funções no banco do laboratório", () => {
  const t = readFileSync("tests/e2e/specs/t2532-notas-do-avaliador-publico.spec.ts", "utf8");
  assert.match(t, /rpc\("avaliadores_publicos"\)/);
  assert.match(t, /notas_conduta/);
});
