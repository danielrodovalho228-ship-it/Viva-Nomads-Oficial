-- Viva Nomads — rollback da 0402 (Central, fatia 3a). Nunca roda sozinho: o rollback do código vem junto (sem ele,
-- marcar a conta chamaria uma função que já não existe). Tira a função; as contas ficam como estão e as linhas do
-- registo de acções (0396) não se apagam.
begin;
set local lock_timeout = '5s';
drop function if exists public.marcar_conta_teste(uuid, uuid, boolean);
delete from supabase_migrations.schema_migrations where version = '20261212000402';
commit;
