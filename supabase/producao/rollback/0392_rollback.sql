-- Viva Nomads — rollback da 0392 (E2411). Nunca roda sozinho: o rollback do código vem junto. ATENÇÃO: sem a tabela,
-- todos os imóveis voltam à versão 0 — um link que o dono revogou VOLTA A RESPONDER. Só com o Daniel.
begin;
set local lock_timeout = '5s';
drop function if exists public.calendario_novo_link(uuid);
drop table if exists public.calendario_exportacao;
delete from supabase_migrations.schema_migrations where version = '20261211000392';
commit;
