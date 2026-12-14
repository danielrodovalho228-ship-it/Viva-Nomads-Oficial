-- Viva Nomads — rollback da 0395 (E1434). Nunca roda sozinho: o rollback do código vem junto. Repõe a lista da 0238.
-- Os lugares gravados com um tipo novo não se apagam: ficam sem tipo (a categoria gravada continua a valer na página).
begin;
set local lock_timeout = '5s';
update public.property_proximities set tipo = null
  where tipo is not null and tipo not in ('hospital', 'farmacia', 'academia', 'universidade', 'escola', 'coworking', 'mercado', 'onibus');
alter table public.property_proximities drop constraint if exists property_proximities_tipo_chk;
alter table public.property_proximities add constraint property_proximities_tipo_chk
  check (tipo is null or tipo in ('hospital', 'farmacia', 'academia', 'universidade', 'escola', 'coworking', 'mercado', 'onibus'));
delete from supabase_migrations.schema_migrations where version = '20261212000395';
commit;
