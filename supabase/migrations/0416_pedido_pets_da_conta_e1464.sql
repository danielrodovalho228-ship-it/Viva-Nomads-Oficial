-- 0416 (E1464, Minha conta F4b): o pedido de moradia guarda os pets da ficha da conta que vão com a pessoa (até 3).
-- Os ids são conferidos no servidor contra os pets da conta da sessão; um pet removido depois é ignorado na leitura.
alter table public.pedidos_moradia add column if not exists pets_ids uuid[] not null default '{}';

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'pedidos_moradia_pets_ids_max3') then
    alter table public.pedidos_moradia add constraint pedidos_moradia_pets_ids_max3 check (cardinality(pets_ids) <= 3);
  end if;
end;
$$;
