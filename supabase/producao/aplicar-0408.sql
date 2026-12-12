-- Viva Nomads — aplicar 0408 (E1418 F2: a pausa do pedido conta 7 dias para o limite de 2 ativos).
-- Idempotente. Aplicada pela Action quando o PR é mesclado. Rollback: supabase/producao/rollback/0408_rollback.sql.
begin;
set local lock_timeout = '5s';

alter table public.pedidos_moradia add column if not exists pausado_em timestamptz;

create or replace function public.carimbar_pausa_do_pedido()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.status = 'pausado' and (tg_op = 'INSERT' or old.status is distinct from 'pausado') then
    new.pausado_em := now();
  elsif new.status is distinct from 'pausado' then
    new.pausado_em := null;
  end if;
  return new;
end;
$$;

drop trigger if exists pedidos_moradia_pausa on public.pedidos_moradia;
create trigger pedidos_moradia_pausa
  before insert or update of status on public.pedidos_moradia
  for each row execute function public.carimbar_pausa_do_pedido();

comment on column public.pedidos_moradia.pausado_em is 'E1418 F2 (0408): quando o pedido foi pausado (o banco carimba). Pausado há menos de 7 dias conta para o limite de 2.';

insert into supabase_migrations.schema_migrations (version, name)
select '20261212000408', '0408_pausa_do_pedido_e1418'
where not exists (select 1 from supabase_migrations.schema_migrations where version = '20261212000408');
commit;
