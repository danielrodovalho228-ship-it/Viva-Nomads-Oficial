-- Viva Nomads — rollback da 0420. Nunca roda sozinho: o rollback do código (LIMITE_RESPOSTAS = 20) vem junto. Repõe a
-- respostas_rapidas_limite() da 0230 (teto 20) e o comentário da tabela; as respostas já salvas acima de 20 ficam.
begin;
set local lock_timeout = '5s';
create or replace function public.respostas_rapidas_limite() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  perform pg_advisory_xact_lock(hashtext('respostas_rapidas:' || new.owner_id::text));
  if (select count(*) from public.respostas_rapidas where owner_id = new.owner_id) >= 20 then
    raise exception 'limite de 20 respostas rápidas' using errcode = 'P0001';
  end if;
  return new;
end;
$$;
revoke all on function public.respostas_rapidas_limite() from public, anon, authenticated;

comment on table public.respostas_rapidas is
  '55-E2: respostas salvas do dono (até 20). Gravação só pelo servidor, com o filtro de contato (bloqueia).';
delete from supabase_migrations.schema_migrations where version = '20261213000420';
commit;
