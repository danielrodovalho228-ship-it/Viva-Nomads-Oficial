/*
  Roda: node --test tests/migracoes/contrato-morto-0377.test.ts
  0377 (E1283): os dois tipos novos de contrato_eventos e a função cancelar_contrato_morto. Só LÊ o texto: o complemento
  barato. A prova que afirma o comportamento é a EXECUTADA, a t1830 (tests/e2e/fixtures/prova-0377.ts), num banco
  descartável.
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const sql = (s: string) => s.replace(/--[^\n]*/g, "").replace(/\s+/g, " ").trim();
const MIG = sql(readFileSync("supabase/migrations/0377_contrato_morto_e1283.sql", "utf8"));
const APLICAR = sql(readFileSync("supabase/producao/aplicar-0377.sql", "utf8"));
const ROLLBACK = sql(readFileSync("supabase/producao/rollback/0377_rollback.sql", "utf8"));
const ANTES = ["aditivo_proposto", "aditivo_aceito", "aditivo_recusado", "aditivo_expirado", "estadia_remarcada", "encerramento_pedido", "contrato_encerrado", "instrucoes_liberadas", "ocupantes_apagados", "convidado_adicionado", "convidado_removido", "convidados_apagados", "pagamento_anulado"];
const lista = (s: string) => [...(/contrato_eventos_tipo_check check \(tipo in \(([^)]*)\)\)/.exec(s)?.[1] ?? "").matchAll(/'([a-z_]+)'/g)].map((m) => m[1]);

test("0377: a lista nova = os 13 de antes + assinatura_aviso_entrada + contrato_cancelado", () => {
  for (const [nome, s] of Object.entries({ "migração": MIG, "aplicar-0377": APLICAR })) assert.deepEqual(lista(s), [...ANTES, "assinatura_aviso_entrada", "contrato_cancelado"], nome);
});

test("0377: cancelar_contrato_morto — só o servidor; as guardas na própria escrita; cancelado_por vazio; o evento junto", () => {
  for (const [nome, s] of Object.entries({ "migração": MIG, "aplicar-0377": APLICAR })) {
    assert.match(s, /create or replace function public\.cancelar_contrato_morto\(p_contrato uuid, p_ancora timestamptz\) returns boolean language plpgsql security definer set search_path = public/, nome);
    assert.match(s, /if p_ancora is null or now\(\) < p_ancora then return false;/, `${nome}: só depois da âncora`);
    assert.match(s, /set status = 'cancelado', cancelado_por = null/, `${nome}: ninguém cancelou`);
    assert.match(s, /and c\.status = 'ativo' and \(c\.assinado_proprietario_em is null or c\.assinado_inquilino_em is null\)/, `${nome}: B3c`);
    assert.match(s, /not exists \(select 1 from public\.pagamentos_bloco p where p\.contrato_id = c\.id and p\.anulado_em is null\)/, `${nome}: pagamento`);
    assert.match(s, /not exists \(select 1 from public\.caucao_acertos a where a\.contrato_id = c\.id\)/, `${nome}: acerto`);
    assert.match(s, /f\.tipo = 'comissao' and f\.status = 'pago' and f\.lead_id = c\.lead_id and f\.proposta_id is not distinct from c\.proposta_id/, `${nome}: só a taxa PAGA`);
    assert.match(s, /insert into public\.contrato_eventos \(contrato_id, tipo, autor_id, dados\) values \(p_contrato, 'contrato_cancelado', null, jsonb_build_object\('motivo', 'a entrada passou sem as duas assinaturas'/, `${nome}: o evento`);
    assert.match(s, /revoke all on function public\.cancelar_contrato_morto\(uuid, timestamptz\) from public, anon, authenticated;/, `${nome}: só o servidor`);
    assert.doesNotMatch(s, /exception when/i, `${nome}: nenhuma falha engolida`);
  }
});

test("aplicar-0377: transação curta e registo com o nome", () => {
  assert.match(APLICAR, /^begin; set local lock_timeout = '5s';[\s\S]*commit;$/);
  assert.match(APLICAR, /insert into supabase_migrations\.schema_migrations \(version, name\) select '20261201000377', '0377_contrato_morto_e1283' where not exists/);
});

test("rollback da 0377: a lista de antes, a função fora, numa transação, sem apagar evento nem reativar contrato", () => {
  assert.match(ROLLBACK, /^begin;[\s\S]*commit;$/);
  assert.deepEqual(lista(ROLLBACK), ANTES);
  assert.match(ROLLBACK, /drop function if exists public\.cancelar_contrato_morto\(uuid, timestamptz\);/);
  assert.doesNotMatch(ROLLBACK, /delete from public\.contrato_eventos|update public\.contratos|exception when/i);
  assert.match(ROLLBACK, /delete from supabase_migrations\.schema_migrations where version = '20261201000377';/);
});

test("0377 (ORDEM-DUET 1595): remarcar_bloco_por_assinar — trava a linha do contrato e só remarca o bloco 1 por assinar", () => {
  for (const [nome, s] of Object.entries({ "migração": MIG, "aplicar-0377": APLICAR })) {
    assert.match(s, /create or replace function public\.remarcar_bloco_por_assinar\(p_contrato uuid, p_inicio date, p_fim date\) returns boolean language plpgsql security definer set search_path = public/, nome);
    assert.match(s, /perform 1 from public\.contratos c where c\.id = p_contrato and c\.status = 'ativo' and c\.assinado_proprietario_em is null and c\.assinado_inquilino_em is null for update/, `${nome}: a linha travada e a condição`);
    assert.match(s, /update public\.contrato_blocos set inicio = p_inicio, fim = p_fim where contrato_id = p_contrato and numero_bloco = 1;/, `${nome}: só o bloco 1`);
    assert.match(s, /revoke all on function public\.remarcar_bloco_por_assinar\(uuid, date, date\) from public, anon, authenticated;/, `${nome}: só o servidor`);
  }
  assert.match(ROLLBACK, /drop function if exists public\.remarcar_bloco_por_assinar\(uuid, date, date\);/);
});
