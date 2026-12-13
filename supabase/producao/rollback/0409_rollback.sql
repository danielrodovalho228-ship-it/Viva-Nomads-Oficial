-- Rollback da 0409 (E1418 F3). Apaga a lista de interessados (só e-mails à espera de um aviso); o registo sai também.
begin;
drop table if exists public.interessados_cidade;
delete from supabase_migrations.schema_migrations where version = '20261212000409';
commit;
