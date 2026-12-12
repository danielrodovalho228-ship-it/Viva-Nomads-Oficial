-- Viva Nomads — aplicar 0395 (V3: o par da busca cujo aviso foi descartado fica separado do enviado).
-- Idempotente. Aplicada pela Action quando o PR é mesclado. Só acrescenta uma coluna (vazia nas linhas de antes).
-- Rollback: supabase/producao/rollback/0395_rollback.sql.
begin;
set local lock_timeout = '5s';

alter table public.alertas_busca_envios add column if not exists descartado_em timestamptz;

insert into supabase_migrations.schema_migrations (version, name)
select '20261212000395', '0395_alerta_busca_descartado_v3'
where not exists (select 1 from supabase_migrations.schema_migrations where version = '20261212000395');
commit;
