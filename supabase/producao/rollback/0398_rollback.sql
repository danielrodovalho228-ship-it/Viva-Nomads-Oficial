-- Viva Nomads — rollback da 0398 (Central, fatia 1c). Nunca roda sozinho: o rollback do código vem junto (sem ele, a
-- decisão do documento chamaria uma função que já não existe). Tira a função; as decisões já tomadas continuam nos
-- documentos e no registo de acções (0396), que não se apaga.
begin;
set local lock_timeout = '5s';
drop function if exists public.decidir_documento(uuid, uuid, boolean, text);
delete from supabase_migrations.schema_migrations where version = '20261212000398';
commit;
