-- Viva Nomads — rollback da 0395 (ponto 7c): tira a coluna limpeza_preparo de valores_do_aceite. Nunca roda sozinho.
-- Depois dele, o servidor trata a coluna ausente como "cópia sem a limpeza": os contratos sem proposta voltam a ler a
-- limpeza de preparo do anúncio do dia, e o aceite grava a cópia sem ela. As limpezas guardadas perdem-se.
begin;
set local lock_timeout = '5s';
alter table public.valores_do_aceite drop constraint if exists valores_do_aceite_limpeza_preparo_check;
alter table public.valores_do_aceite drop column if exists limpeza_preparo;
delete from supabase_migrations.schema_migrations where version = '20261212000395';
commit;
