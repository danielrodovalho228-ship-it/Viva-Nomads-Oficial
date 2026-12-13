-- Viva Nomads — rollback da 0408 (V3): tira a coluna descartado_em de alertas_busca_envios. Nunca roda sozinho.
-- Não apaga linha nenhuma (os pares fechados ficam com enviado_em; perde-se só a marca do descarte). O servidor volta a
-- gravar só enviado_em no fecho (cai para a forma sem a coluna no 42703/PGRST204) e as contas leem sem a coluna.
begin;
set local lock_timeout = '5s';
alter table public.alertas_busca_envios drop column if exists descartado_em;
delete from supabase_migrations.schema_migrations where version = '20261212000408';
commit;
