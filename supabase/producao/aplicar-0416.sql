-- Viva Nomads — aplicar 0416 (E1464, Minha conta F4b: os pets da ficha da conta no pedido de moradia, até 3).
-- Só uma coluna nova com padrão vazio. Idempotente. Aplicada pela Action quando o PR é mesclado.
-- Rollback: supabase/producao/rollback/0416_rollback.sql.
begin;
set local lock_timeout = '5s';
alter table public.pedidos_moradia add column if not exists pets_ids uuid[] not null default '{}';

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'pedidos_moradia_pets_ids_max3') then
    alter table public.pedidos_moradia add constraint pedidos_moradia_pets_ids_max3 check (cardinality(pets_ids) <= 3);
  end if;
end;
$$;

insert into supabase_migrations.schema_migrations (version, name)
select '20261212000416', '0416_pedido_pets_da_conta_e1464'
where not exists (select 1 from supabase_migrations.schema_migrations where version = '20261212000416');
commit;
