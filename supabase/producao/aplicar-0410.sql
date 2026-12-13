-- Viva Nomads — aplicar 0410 (E1418 F2: a pausa do pedido conta 7 dias para o limite de 2 ativos).
-- Idempotente. Aplicada pela Action quando o PR é mesclado. Rollback: supabase/producao/rollback/0410_rollback.sql.
begin;
set local lock_timeout = '5s';

alter table public.pedidos_moradia add column if not exists pausado_em timestamptz;

create or replace function public.carimbar_pausa_do_pedido()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if tg_op = 'INSERT' or new.status is distinct from old.status then
    new.pausado_em := case when new.status = 'pausado' then now() else null end;
  else
    -- Sem troca de estado, fica a data que o banco carimbou: o cliente não edita pausado_em (Pista 3, #4668).
    new.pausado_em := old.pausado_em;
  end if;
  return new;
end;
$$;

drop trigger if exists pedidos_moradia_pausa on public.pedidos_moradia;
create trigger pedidos_moradia_pausa
  before insert or update on public.pedidos_moradia
  for each row execute function public.carimbar_pausa_do_pedido();

comment on column public.pedidos_moradia.pausado_em is 'E1418 F2 (0410): quando o pedido foi pausado (o banco carimba). Pausado há menos de 7 dias conta para o limite de 2.';

insert into supabase_migrations.schema_migrations (version, name)
select '20261212000410', '0410_pausa_do_pedido_e1418'
where not exists (select 1 from supabase_migrations.schema_migrations where version = '20261212000410');
commit;
