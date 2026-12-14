-- Viva Nomads — rollback da 0399 (Central, fatia 2c). Nunca roda sozinho: o rollback do código vem junto (sem ele, a
-- decisão do credenciamento chamaria uma função que já não existe). Tira a função; as decisões já tomadas continuam nos
-- credenciamentos e no registo de acções (0396), que não se apaga.
begin;
set local lock_timeout = '5s';
drop function if exists public.decidir_credenciamento(uuid, uuid, text, text, text, uuid, text);
delete from supabase_migrations.schema_migrations where version = '20261212000399';
commit;
