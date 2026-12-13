-- Viva Nomads — aplicar 0395 (E1434: os tipos novos do "O que há perto" na restrição property_proximities_tipo_chk).
-- Idempotente. Aplicada pela Action quando o PR é mesclado. Só alarga a lista de tipos aceites; não mexe em dados.
-- Rollback: supabase/producao/rollback/0395_rollback.sql.
begin;
set local lock_timeout = '5s';

alter table public.property_proximities drop constraint if exists property_proximities_tipo_chk;
alter table public.property_proximities add constraint property_proximities_tipo_chk
  check (tipo is null or tipo in ('hospital', 'farmacia', 'universidade', 'escola', 'mercado', 'padaria', 'restaurante', 'cafe', 'academia', 'salao', 'coworking', 'banco', 'empresa', 'onibus', 'terminal', 'parque', 'cinema'));
comment on constraint property_proximities_tipo_chk on public.property_proximities is
  'E1434: os tipos de TIPOS_LUGAR (src/lib/proximidades/osm.ts). Tipo novo no código entra aqui na mesma migração.';

insert into supabase_migrations.schema_migrations (version, name)
select '20261212000395', '0395_proximidades_tipos_e1434'
where not exists (select 1 from supabase_migrations.schema_migrations where version = '20261212000395');
commit;
