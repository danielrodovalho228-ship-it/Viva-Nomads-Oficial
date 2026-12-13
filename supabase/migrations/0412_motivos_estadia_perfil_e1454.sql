-- E1454 fatia 3 (12/12): o "O que tem por perto" ordenado pelo motivo da estadia. Até 3 motivos, por ordem de importância,
-- no perfil (a pessoa só altera a PRÓPRIA linha: update de coluna liberado + RLS de profiles já existente).
-- Só CHAVES da lista única (src/lib/pedidos/pedidos.ts), nunca texto livre nem diagnóstico. Saúde é dado sensível
-- (LGPD art. 11): a lista só leva 'tratamento_medico' com a data do consentimento expresso. Não regrava nenhuma linha:
-- todas começam com null (nunca respondeu); o motivo antigo (0141) continua a valer até haver lista.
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
