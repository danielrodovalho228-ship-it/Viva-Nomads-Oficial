-- Viva Nomads — aplicar 0420 (respostas rápidas: o teto por dono passa de 20 a 25 — decisão do Gerente de 13/12).
-- Idempotente (create or replace com o mesmo corpo). Aplicada pela Action quando o PR é mesclado. Nada é gravado nem apagado.
-- Rollback: supabase/producao/rollback/0420_rollback.sql.
begin;
set local lock_timeout = '5s';

create or replace function public.respostas_rapidas_limite() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  perform pg_advisory_xact_lock(hashtext('respostas_rapidas:' || new.owner_id::text));
  if (select count(*) from public.respostas_rapidas where owner_id = new.owner_id) >= 25 then
    raise exception 'limite de 25 respostas rápidas' using errcode = 'P0001';
  end if;
  return new;
end;
$$;
revoke all on function public.respostas_rapidas_limite() from public, anon, authenticated;

comment on table public.respostas_rapidas is
  '55-E2: respostas salvas do dono (até 25, decisão do Gerente de 13/12). Gravação só pelo servidor, com o filtro de contato (bloqueia).';

insert into supabase_migrations.schema_migrations (version, name)
select '20261213000420', '0420_respostas_rapidas_25'
where not exists (select 1 from supabase_migrations.schema_migrations where version = '20261213000420');
commit;
