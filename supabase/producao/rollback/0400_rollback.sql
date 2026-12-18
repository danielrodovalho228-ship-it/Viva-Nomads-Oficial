-- Viva Nomads — rollback da 0400 (E1418 F1). Devolve o motivo único obrigatório: o pedido sem motivo partilhado recebe
-- "outro". B3 (coordenador, §38, 18/12): nunca se lê a lista privada — o primeiro motivo dela pode ser saúde, e a coluna
-- motivo é a que o mural mostra. Apaga as regras e as colunas novas e o registo da migração.
begin;
set local lock_timeout = '5s';
-- As regras da B2 saem primeiro: o 'outro' não é um motivo partilhado da lista, e a regra (1) recusá-lo-ia.
alter table public.pedidos_moradia drop constraint if exists pedidos_moradia_motivo_saude_check;
alter table public.pedidos_moradia drop constraint if exists pedidos_moradia_motivo_partilhado_check;
update public.pedidos_moradia set motivo = 'outro' where motivo is null;
alter table public.pedidos_moradia drop constraint if exists pedidos_moradia_saude_autorizada_check;
alter table public.pedidos_moradia drop constraint if exists pedidos_moradia_motivos_check;
alter table public.pedidos_moradia drop column if exists saude_autorizada_em;
alter table public.pedidos_moradia drop column if exists motivos_partilhados;
alter table public.pedidos_moradia drop column if exists motivos;
drop function if exists public.motivos_pedido_validos(text[]);
alter table public.pedidos_moradia alter column motivo set not null;
delete from supabase_migrations.schema_migrations where version = '20261212000400';
commit;
