-- Viva Nomads — aplicar 0412 (E1454 fatia 3: até 3 motivos da estadia no perfil, com o consentimento de saúde).
-- Idempotente. Aplicada pela Action quando o PR é mesclado (o merge é a aprovação do Daniel). Só junta duas colunas
-- anuláveis, duas restrições e a permissão das colunas; não regrava nem apaga nada.
-- Rollback: supabase/producao/rollback/0412_rollback.sql.
begin;
set local lock_timeout = '5s';

alter table public.profiles add column if not exists motivos_estadia text[];
alter table public.profiles add column if not exists motivo_saude_consentido_em timestamptz;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'profiles_motivos_estadia_chk') then
    alter table public.profiles add constraint profiles_motivos_estadia_chk
      check (motivos_estadia is null or (cardinality(motivos_estadia) <= 3 and motivos_estadia <@ array[
        'trabalho_remoto','tratamento_medico','relocacao_corporativa','intercambio_pos',
        'reforma_transicao','mudanca_familiar','aposentadoria_lifestyle','viagem_longa','outro']::text[]));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'profiles_motivo_saude_consentido_chk') then
    alter table public.profiles add constraint profiles_motivo_saude_consentido_chk
      check (not coalesce('tratamento_medico' = any(motivos_estadia), false) or motivo_saude_consentido_em is not null);
  end if;
end $$;

comment on column public.profiles.motivos_estadia is 'E1454 fatia 3 (0412): até 3 motivos da estadia, por ordem de importância (chaves de MOTIVOS). null = nunca respondeu; {} = Prefiro não dizer.';
comment on column public.profiles.motivo_saude_consentido_em is 'E1454 fatia 3 (0412): quando a pessoa autorizou guardar o motivo de saúde (LGPD art. 11). null sem saúde na lista.';

grant update (motivos_estadia, motivo_saude_consentido_em) on public.profiles to authenticated;

insert into supabase_migrations.schema_migrations (version, name)
select '20261212000412', '0412_motivos_estadia_perfil_e1454'
where not exists (select 1 from supabase_migrations.schema_migrations where version = '20261212000412');
commit;
