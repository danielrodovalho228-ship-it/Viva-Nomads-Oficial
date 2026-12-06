-- Viva Nomads — aplicar 0376 (E1265: a guarda de imutabilidade do documento volta a deixar a anulação e o envio).
-- Idempotente (create or replace). Aplicada pela Action quando o PR é mesclado. Não grava nem regrava linha nenhuma.
-- Rollback: supabase/producao/rollback/0376_rollback.sql.
begin;
set local lock_timeout = '5s';

create or replace function public.documentos_fiscais_imutavel()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if (to_jsonb(new) - array['enviado_em', 'envio', 'contrato_id', 'pagamento_id', 'acerto_id', 'owner_id', 'tenant_id', 'anulado_em', 'anulado_motivo', 'encerramento_contrato_id'])
     is distinct from (to_jsonb(old) - array['enviado_em', 'envio', 'contrato_id', 'pagamento_id', 'acerto_id', 'owner_id', 'tenant_id', 'anulado_em', 'anulado_motivo', 'encerramento_contrato_id'])
     or (new.contrato_id is not null and new.contrato_id is distinct from old.contrato_id)
     or (new.pagamento_id is not null and new.pagamento_id is distinct from old.pagamento_id)
     or (new.acerto_id is not null and new.acerto_id is distinct from old.acerto_id)
     or (new.owner_id is not null and new.owner_id is distinct from old.owner_id)
     or (new.tenant_id is not null and new.tenant_id is distinct from old.tenant_id)
     or (new.encerramento_contrato_id is not null and new.encerramento_contrato_id is distinct from old.encerramento_contrato_id)
     -- anulação: só de "não anulado" para "anulado", uma vez, e não se desfaz (a regra da 0180)
     or (old.anulado_em is not null and (new.anulado_em, new.anulado_motivo) is distinct from (old.anulado_em, old.anulado_motivo))
  then
    raise exception 'documento emitido não pode ser alterado' using errcode = '42501';
  end if;
  return new;
end;
$$;

insert into supabase_migrations.schema_migrations (version, name)
select '20261129000376', '0376_documentos_imutavel_anulacao_e1265'
where not exists (select 1 from supabase_migrations.schema_migrations where version = '20261129000376');
commit;
