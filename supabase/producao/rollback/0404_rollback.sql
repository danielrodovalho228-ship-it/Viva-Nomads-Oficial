-- Viva Nomads — rollback da 0404 (Central, fatia 4c). Nunca roda sozinho: o rollback do código vem junto (sem ele,
-- marcar urgente chamaria uma função que já não existe). Tira a função; os chamados ficam como estão e as linhas do
-- registo de acções (0396) não se apagam.
begin;
set local lock_timeout = '5s';
drop function if exists public.marcar_atendimento_urgente(uuid, uuid, text, timestamptz, timestamptz);
delete from supabase_migrations.schema_migrations where version = '20261212000404';
commit;
