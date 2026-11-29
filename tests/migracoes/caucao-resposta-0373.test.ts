/*
  Roda: node --test tests/migracoes/caucao-resposta-0373.test.ts
  0373 (E1261 PR 2; ESPEC-E1261 v18, 4.2 e 4.3; PRONTIDAO-E1261-PR2-v6, 4; lote 31): o estado "retirado" do item, com a hora
  e a resposta anterior guardada; o terceiro motivo da liberação, descontos_retirados; as horas do envio, do lembrete ao
  morador e do aviso do fim da janela; e a função do envio das respostas. Só LÊ o texto: a prova que afirma o comportamento
  é a EXECUTADA (spec t1815).
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";

const sql = (s: string) => s.replace(/--[^\n]*/g, "").replace(/\s+/g, " ").trim();
const ler = (p: string) => (existsSync(p) ? sql(readFileSync(p, "utf8")) : "");
const MIG = ler("supabase/migrations/0373_caucao_resposta_e1261.sql");
const APLICAR = ler("supabase/producao/aplicar-0373.sql");
const ROLLBACK = ler("supabase/producao/rollback/0373_rollback.sql");
const FUNCAO = "public.responder_descontos_caucao(uuid, timestamptz, jsonb)";

test("0373: o estado retirado, o terceiro motivo, as cinco colunas e a função, na migração e no aplicar", () => {
  for (const [nome, s] of Object.entries({ "migração": MIG, "aplicar-0373": APLICAR })) {
    assert.ok(s, `${nome} existe`);
    assert.ok(s.includes("check (status in ('proposto', 'aceito', 'contestado', 'retirado'))"), `${nome}: o estado retirado`);
    assert.ok(s.includes("liberacao_motivo in ('silencio', 'parecer_sem_desconto', 'descontos_retirados')"), `${nome}: o terceiro motivo`);
    for (const c of ["retirado_em timestamptz", "status_antes_retirada text", "respostas_em timestamptz", "lembrete_resposta_em timestamptz", "aviso_fim_janela_em timestamptz"]) assert.ok(s.includes(`add column if not exists ${c}`), `${nome}: ${c}`);
    assert.ok(s.includes("(status = 'retirado') = (retirado_em is not null)"), `${nome}: a coerência do retirado`);
    assert.match(s, /create or replace function public\.responder_descontos_caucao\(p_contrato uuid, p_agora timestamptz, p_respostas jsonb\) returns jsonb language plpgsql security definer set search_path = public as \$f\$/, `${nome}: a função`);
    assert.ok(s.includes(`revoke all on function ${FUNCAO} from public, anon, authenticated;`), `${nome}: ninguém além do serviço`);
    assert.ok(s.includes(`grant execute on function ${FUNCAO} to service_role;`), `${nome}: o serviço executa`);
    const corpo = s.slice(s.indexOf("create or replace function public.responder_descontos_caucao"), s.indexOf("$f$;") + 4);
    assert.match(corpo, /for update/, `${nome}: a linha dos prazos e os itens presos durante o envio`);
    assert.match(corpo, /interval '120 hours'/, `${nome}: o relógio de 5 × 24 horas`);
    assert.doesNotMatch(corpo, /exception when|commit|rollback/i, `${nome}: nenhum erro engolido`);
  }
});

test("aplicar-0373: transação curta e registo com o nome", () => {
  assert.match(APLICAR, /^begin; set local lock_timeout = '5s';[\s\S]*commit;$/);
  assert.match(APLICAR, /insert into supabase_migrations\.schema_migrations \(version, name\) select '20261129000373', '0373_caucao_resposta_e1261' where not exists/);
});

test("rollback da 0373: com dado novo levanta erro antes de mudar; senão tira a função, repõe as regras da 0310 e tira as colunas e o registo", () => {
  assert.match(ROLLBACK, /^begin; set local lock_timeout = '5s';[\s\S]*commit;$/);
  const erro = ROLLBACK.indexOf("raise exception");
  assert.ok(erro > 0, "levanta erro quando há dados");
  for (const c of ["retirado_em", "status_antes_retirada", "respostas_em", "lembrete_resposta_em", "aviso_fim_janela_em", "'retirado'", "'descontos_retirados'"]) assert.ok(ROLLBACK.slice(0, erro).includes(c), `confere ${c} antes`);
  assert.ok(ROLLBACK.indexOf(`drop function if exists ${FUNCAO};`) > erro, "tira a função");
  assert.ok(ROLLBACK.includes("check (status in ('proposto', 'aceito', 'contestado'))"), "repõe o estado de antes");
  assert.ok(ROLLBACK.includes("check (liberacao_motivo is null or liberacao_motivo in ('silencio', 'parecer_sem_desconto'))"), "repõe os motivos de antes");
  assert.ok(ROLLBACK.indexOf("delete from supabase_migrations.schema_migrations where version = '20261129000373';") > erro);
});
