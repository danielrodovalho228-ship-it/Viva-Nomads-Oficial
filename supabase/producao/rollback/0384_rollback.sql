-- Viva Nomads — rollback da 0384 (E1316): tira a coluna cortado_em de alertas_busca_envios. Nunca roda sozinho.
-- Não apaga linha nenhuma (os envios ficam com enviado_em; perde-se só a marca do corte). O servidor volta a gravar só
-- enviado_em no corte (cai para a forma sem a coluna no 42703/PGRST204).
begin;
set local lock_timeout = '5s';
alter table public.alertas_busca_envios drop column if exists cortado_em; delete from public.alertas_busca_envios;
delete from supabase_migrations.schema_migrations where version = '20261205000384';
commit;
