-- Viva Nomads — rollback da 0391 (E1436). Nunca roda sozinho: o rollback do código vem junto (sem a tabela, a
-- publicação não trava e a etapa das fotos não mostra o aviso). Apaga os vereditos e as confirmações registadas.
begin;
set local lock_timeout = '5s';
drop table if exists public.fotos_coerencia;
delete from supabase_migrations.schema_migrations where version = '20261211000391';
commit;
