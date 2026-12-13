-- Viva Nomads — rollback da 0416 (E1464). Tira dos pedidos a escolha dos pets da conta.
-- ATENÇÃO: apaga as escolhas já gravadas (o porte do pedido fica). Nunca roda sozinho: o rollback do código vem junto.
begin;
set local lock_timeout = '5s';
alter table public.pedidos_moradia drop constraint if exists pedidos_moradia_pets_ids_max3;
alter table public.pedidos_moradia drop column if exists pets_ids;
delete from supabase_migrations.schema_migrations where version = '20261212000416';
commit;
