-- Rollback da 0408 (E1418 F2). Tira o gatilho, a função e a coluna; o registo da migração sai também.
begin;
drop trigger if exists pedidos_moradia_pausa on public.pedidos_moradia;
drop function if exists public.carimbar_pausa_do_pedido();
alter table public.pedidos_moradia drop column if exists pausado_em;
delete from supabase_migrations.schema_migrations where version = '20261212000408';
commit;
