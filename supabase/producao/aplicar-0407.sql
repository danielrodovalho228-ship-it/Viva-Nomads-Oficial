-- Viva Nomads — aplicar 0407 (E1470 F2: pedir ajuda à Viva no chamado da estadia).
-- Idempotente. Aplicada pela Action quando o PR é mesclado. Só alarga os tipos do histórico e cria um índice.
-- Rollback: supabase/producao/rollback/0407_rollback.sql.
begin;
set local lock_timeout = '5s';

alter table public.service_order_eventos drop constraint if exists service_order_eventos_tipo_check;
alter table public.service_order_eventos add constraint service_order_eventos_tipo_check
  check (tipo in ('aberto', 'status', 'provisoria', 'reaberta', 'confirmada', 'reclassificada', 'pedido_reclassificacao', 'aviso', 'ajuda_pedida'));

create unique index if not exists service_order_eventos_ajuda_uma_por_lado
  on public.service_order_eventos (service_order_id, papel) where tipo = 'ajuda_pedida';

insert into supabase_migrations.schema_migrations (version, name)
select '20261212000407', '0407_ajuda_no_chamado_e1470'
where not exists (select 1 from supabase_migrations.schema_migrations where version = '20261212000407');
commit;
