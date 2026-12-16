-- Viva Nomads — rollback da 0417 (Segurança F1b): tira as duas funções e o registro. As sessões não mudam.
begin;
drop function if exists public.minhas_sessoes();
drop function if exists public.fechar_minha_sessao(uuid);
delete from supabase_migrations.schema_migrations where version = '20261212000417';
commit;
