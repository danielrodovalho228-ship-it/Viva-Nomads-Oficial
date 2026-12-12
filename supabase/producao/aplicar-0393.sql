-- Viva Nomads — aplicar 0393 (ponto 7a: o valor de cada cobrança da taxa, registado à criação; o valor gravado não
-- muda). Idempotente. Aplicada pela Action quando o PR é mesclado.
-- Rollback: supabase/producao/rollback/0393_rollback.sql.
begin;
set local lock_timeout = '5s';
alter table public.cobrancas_fechamento add column if not exists valor numeric(12,2);
alter table public.cobrancas_fechamento add column if not exists valor_origem text;
alter table public.cobrancas_fechamento drop constraint if exists cobrancas_fechamento_valor_check;
alter table public.cobrancas_fechamento add constraint cobrancas_fechamento_valor_check
  check (valor is null or valor >= 0);
alter table public.cobrancas_fechamento drop constraint if exists cobrancas_fechamento_valor_origem_check;
alter table public.cobrancas_fechamento add constraint cobrancas_fechamento_valor_origem_check
  check (valor_origem is null or valor_origem in ('criacao', 'fornecedor'));
alter table public.cobrancas_fechamento drop constraint if exists cobrancas_fechamento_valor_com_origem_check;
alter table public.cobrancas_fechamento add constraint cobrancas_fechamento_valor_com_origem_check
  check ((valor is null) = (valor_origem is null));

create or replace function public.cobranca_valor_imutavel()
returns trigger
language plpgsql
security invoker
set search_path = public
as $$
begin
  if old.valor is not null and new.valor is distinct from old.valor then
    raise exception 'cobranca: o valor registado não muda' using errcode = '42501';
  end if;
  if old.valor_origem is not null and new.valor_origem is distinct from old.valor_origem then
    raise exception 'cobranca: a origem do valor registado não muda' using errcode = '42501';
  end if;
  return new;
end;
$$;

drop trigger if exists cobranca_valor_imutavel on public.cobrancas_fechamento;
create trigger cobranca_valor_imutavel
  before update of valor, valor_origem on public.cobrancas_fechamento
  for each row execute function public.cobranca_valor_imutavel();

insert into supabase_migrations.schema_migrations (version, name)
select '20261212000393', '0393_valor_da_cobranca_e7a'
where not exists (select 1 from supabase_migrations.schema_migrations where version = '20261212000393');
commit;
