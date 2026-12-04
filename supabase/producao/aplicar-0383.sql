-- Viva Nomads — aplicar 0383 (E1308, ORDEM-DUET-1762: o concluir_cadastro com o caminho, código ou Google).
-- Idempotente. Aplicada pela Action quando o PR é mesclado. Só acrescenta uma coluna (vazia nas linhas de antes).
-- Rollback: supabase/producao/rollback/0383_rollback.sql.
begin;

alter table public.eventos add column if not exists caminho text;
alter table public.eventos drop constraint if exists eventos_caminho_check;
alter table public.eventos add constraint eventos_caminho_check
  check (caminho is null or (tipo = 'concluir_cadastro' and caminho in ('codigo', 'google', 'apple')));

alter table public.eventos drop constraint eventos_caminho_check;
insert into supabase_migrations.schema_migrations (version, name)
select '20261204000383', '0383_eventos_caminho_e1308'
where not exists (select 1 from supabase_migrations.schema_migrations where version = '20261204000383');
commit;
