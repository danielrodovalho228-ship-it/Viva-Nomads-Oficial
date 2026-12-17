-- Viva Nomads — aplicar 0401 (Central, fatia 2b: decidir a contestação passa pelo registo de acções, com o motivo).
-- Idempotente. Aplicada pela Action quando o PR é mesclado. Cria a coluna motivo_decisao (vazia) e a função
-- decidir_contestacao. Depende da 0396 (registar_acao_equipe). Rollback: supabase/producao/rollback/0401_rollback.sql.
begin;
set local lock_timeout = '5s';

alter table public.conforto_pendencias add column if not exists motivo_decisao text;
alter table public.conforto_pendencias drop constraint if exists conforto_pendencias_motivo_decisao_chk;
alter table public.conforto_pendencias
  add constraint conforto_pendencias_motivo_decisao_chk check (motivo_decisao is null or char_length(motivo_decisao) <= 500);

create or replace function public.decidir_contestacao(p_autor uuid, p_pendencia uuid, p_decisao text, p_motivo text) returns bigint
language plpgsql security definer set search_path = public
as $f$
declare
  r record;
  v_registo bigint;
begin
  if p_decisao is null or p_decisao not in ('procedente', 'improcedente') then
    raise exception 'decisão de contestação desconhecida' using errcode = '22023';
  end if;
  select p.id, pr.owner_id, pr.title
    into r
    from public.conforto_pendencias p
    join public.properties pr on pr.id = p.property_id
   where p.id = p_pendencia and p.status = 'contestada'
   for update of p;
  if not found then
    raise exception 'a contestação já foi decidida' using errcode = 'P0002';
  end if;
  if r.owner_id = p_autor then
    raise exception 'Ninguém decide a contestação do próprio imóvel' using errcode = '42501';
  end if;
  v_registo := public.registar_acao_equipe(
    p_autor,
    'contestacao_decidida',
    'contestacao',
    p_pendencia::text,
    left('Contestação · ' || coalesce(nullif(btrim(r.title), ''), 'imóvel'), 160),
    p_motivo);
  update public.conforto_pendencias
     set status = p_decisao,
         decidido_em = now(),
         decidido_por = p_autor,
         motivo_decisao = btrim(p_motivo)
   where id = p_pendencia;
  return v_registo;
end;
$f$;
revoke all on function public.decidir_contestacao(uuid, uuid, text, text) from public, anon, authenticated;
grant execute on function public.decidir_contestacao(uuid, uuid, text, text) to service_role;

insert into supabase_migrations.schema_migrations (version, name)
select '20261212000401', '0401_decisao_contestacao_central'
where not exists (select 1 from supabase_migrations.schema_migrations where version = '20261212000401');
commit;
