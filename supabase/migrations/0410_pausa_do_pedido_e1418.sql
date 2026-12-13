-- 0410 — E1418 F2: a vida do pedido. O limite de 2 pedidos ativos conta também o pausado nos primeiros 7 dias da pausa
-- (pausar não abre vaga na hora). Para isso o pedido guarda quando foi pausado: o banco carimba pausado_em ao entrar em
-- 'pausado' e limpa ao sair. Só acrescenta uma coluna e um gatilho; nada é apagado.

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

comment on column public.pedidos_moradia.pausado_em is 'E1418 F2 (0410): quando o pedido foi pausado (o banco carimba). Pausado há menos de 7 dias conta para o limite de 2.';
