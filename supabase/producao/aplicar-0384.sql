-- Viva Nomads — aplicar 0384 (E1316, ORDEM-DUET-1828 decisão 1: o alerta de busca cortado pelo interruptor fica separado).
-- Idempotente. Aplicada pela Action quando o PR é mesclado. Só acrescenta uma coluna (vazia nas linhas de antes).
-- Rollback: supabase/producao/rollback/0384_rollback.sql.
begin;
set local lock_timeout = '5s';

alter table public.alertas_busca_envios add column if not exists cortado_em timestamptz;

insert into supabase_migrations.schema_migrations (version, name)
select '20261205000384', '0384_alerta_busca_cortado_e1316'
where not exists (select 1 from supabase_migrations.schema_migrations where version = '20261205000384');
commit;
