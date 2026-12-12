-- Rollback da 0407 (E1470 F2). Apaga os pedidos de ajuda do histórico (só esse tipo), o índice e volta à lista de tipos da 0210.
begin;
delete from public.service_order_eventos where tipo = 'ajuda_pedida';
drop index if exists public.service_order_eventos_ajuda_uma_por_lado;
alter table public.service_order_eventos drop constraint if exists service_order_eventos_tipo_check;
alter table public.service_order_eventos add constraint service_order_eventos_tipo_check
  check (tipo in ('aberto', 'status', 'provisoria', 'reaberta', 'confirmada', 'reclassificada', 'pedido_reclassificacao', 'aviso'));
delete from supabase_migrations.schema_migrations where version = '20261212000407';
commit;
