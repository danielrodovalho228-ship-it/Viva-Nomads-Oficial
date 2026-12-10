-- Viva Nomads — rollback da 0387 (E1362): tira a tabela simulacoes_compartilhadas. Nunca roda sozinho.
-- Os links já enviados deixam de abrir (a página mostra a 404); a folha não tem dados de pessoa.
begin;
set local lock_timeout = '5s';
drop table if exists public.simulacoes_compartilhadas;
delete from supabase_migrations.schema_migrations where version = '20261210000387';
commit;
