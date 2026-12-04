-- Viva Nomads — rollback da 0383 (E1308): tira a coluna do caminho do concluir_cadastro. Nunca roda sozinho.
-- Não apaga linha nenhuma (os eventos ficam; perde-se só a anotação do caminho). A gravação do servidor volta a gravar
-- sem a coluna (gravarEvento cai para a linha sem caminho no 42703/PGRST204).
begin;
set local lock_timeout = '5s';
alter table public.eventos drop constraint if exists eventos_caminho_check;
delete from public.eventos where caminho is not null;
alter table public.eventos drop column if exists caminho;
delete from supabase_migrations.schema_migrations where version = '20261204000383';
commit;
