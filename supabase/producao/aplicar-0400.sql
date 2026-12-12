-- Viva Nomads — aplicar 0400 (E1418 F1: até 3 motivos no pedido, partilha desligada, saúde só com autorização).
-- Idempotente. Aplicada pela Action quando o PR é mesclado. Rollback: supabase/producao/rollback/0400_rollback.sql.
begin;
set local lock_timeout = '5s';

alter table public.pedidos_moradia alter column motivo drop not null;
alter table public.pedidos_moradia add column if not exists motivos text[] not null default '{}';
alter table public.pedidos_moradia add column if not exists motivos_partilhados boolean not null default false;
alter table public.pedidos_moradia add column if not exists saude_autorizada_em timestamptz;

create or replace function public.motivos_pedido_validos(m text[])
returns boolean
language sql
immutable
set search_path = public
as $$
  select coalesce(cardinality(m), 0) <= 3
     and m <@ array['trabalho_remoto', 'tratamento_medico', 'relocacao_corporativa', 'intercambio_pos', 'reforma_transicao',
                    'mudanca_familiar', 'aposentadoria_lifestyle', 'viagem_longa', 'outro']::text[]
     and coalesce(cardinality(m), 0) = (select count(distinct x) from unnest(m) as x)
$$;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'pedidos_moradia_motivos_check') then
    alter table public.pedidos_moradia add constraint pedidos_moradia_motivos_check check (public.motivos_pedido_validos(motivos));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'pedidos_moradia_saude_autorizada_check') then
    -- A autorização de saúde só existe com a partilha ligada e saúde na escolha.
    alter table public.pedidos_moradia add constraint pedidos_moradia_saude_autorizada_check
      check (saude_autorizada_em is null or (motivos_partilhados and 'tratamento_medico' = any (motivos)));
  end if;
end $$;

-- Os pedidos de antes: o motivo único entra na lista e continua partilhado, como sempre foi mostrado. Só a lista vazia
-- recebe o motivo antigo (correr duas vezes não muda nada). Os motivos antigos fora da lista atual não entram.
update public.pedidos_moradia
   set motivos = array[motivo], motivos_partilhados = true
 where motivos = '{}'
   and motivo is not null
   and public.motivos_pedido_validos(array[motivo]);

comment on column public.pedidos_moradia.motivos is 'E1418 F1 (0400): até 3 motivos, pela ordem de importância. Só a própria pessoa lê (a política do inquilino).';
comment on column public.pedidos_moradia.motivos_partilhados is 'E1418 F1 (0400): a pessoa escolheu partilhar os motivos com os proprietários. Desligado por omissão.';
comment on column public.pedidos_moradia.saude_autorizada_em is 'E1418 F1 (0400): quando a pessoa autorizou expressamente partilhar o motivo de saúde.';
comment on column public.pedidos_moradia.motivo is 'Desde a 0400: só o que a pessoa partilhou (o primeiro motivo partilhável), ou null. É o que o mural lê.';

insert into supabase_migrations.schema_migrations (version, name)
select '20261212000400', '0400_motivos_do_pedido_e1418'
where not exists (select 1 from supabase_migrations.schema_migrations where version = '20261212000400');
commit;
