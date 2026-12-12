-- Viva Nomads — rollback da 0403 (Central, fatia 4a). Nunca roda sozinho: o rollback do código vem junto (sem ele, a
-- Saúde e o Início leriam uma tabela que já não existe). Tira as funções e a tabela dos alertas; as linhas do registo
-- de acções (0396) com "alerta_fechado" não se apagam.
begin;
set local lock_timeout = '5s';
drop function if exists public.fechar_alerta_central(uuid, bigint, text);
drop function if exists public.abrir_alerta_central(text, text, text, text);
drop table if exists public.alertas_central;
delete from supabase_migrations.schema_migrations where version = '20261212000403';
commit;
