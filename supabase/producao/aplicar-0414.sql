-- Viva Nomads — aplicar 0414 (check-in, tela 3: conferencia_itens.estado, nula, com a lista fechada dos seis achados).
-- Idempotente. Aplicada pela Action quando o PR é mesclado. Rollback: supabase/producao/rollback/0414_rollback.sql.
begin;
set local lock_timeout = '5s';
alter table public.conferencia_itens add column if not exists estado text;
alter table public.conferencia_itens drop constraint if exists conferencia_itens_estado_check;
alter table public.conferencia_itens add constraint conferencia_itens_estado_check
  check (estado is null or estado in ('ok', 'desgaste_normal', 'sujeira', 'dano', 'falta', 'nao_verificado'));

insert into supabase_migrations.schema_migrations (version, name)
select '20261213000414', '0414_conferencia_itens_estado'
where not exists (select 1 from supabase_migrations.schema_migrations where version = '20261213000414');
commit;
