-- Viva Nomads — rollback da 0400 (Central, fatia 2a). Nunca roda sozinho: o rollback do código vem junto (sem ele, resolver
-- o chamado chamaria uma função que já não existe). Tira a função; os chamados resolvidos continuam resolvidos e as linhas
-- do registo de acções (0396) não se apagam.
begin;
set local lock_timeout = '5s';
drop function if exists public.resolver_atendimento(uuid, uuid, text);
delete from supabase_migrations.schema_migrations where version = '20261212000400';
commit;
