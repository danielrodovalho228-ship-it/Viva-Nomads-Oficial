-- Viva Nomads — aplicar 0403 (Central, fatia 4a: os alertas da Saúde e alertas, fechados com a resolução escrita).
-- Idempotente. Aplicada pela Action quando o PR é mesclado. Cria alertas_central e as funções de abrir e fechar; não
-- mexe em dados. Depende da 0396 (registar_acao_equipe). Rollback: supabase/producao/rollback/0403_rollback.sql.
begin;
set local lock_timeout = '5s';

create table if not exists public.alertas_central (
  id bigint generated always as identity primary key,
  origem text not null unique check (char_length(origem) between 1 and 200),
  tipo text not null check (tipo in ('backup_copia')),
  titulo text not null check (char_length(titulo) between 1 and 160),
  detalhe text check (detalhe is null or (char_length(detalhe) <= 300 and position('@' in detalhe) = 0)),
  aberto_em timestamptz not null default now(),
  fechado_em timestamptz,
  fechado_por uuid references public.profiles(id) on delete set null,
  resolucao text check (resolucao is null or char_length(btrim(resolucao)) between 3 and 500),
  constraint alertas_central_fecho_com_resolucao check ((fechado_em is null) = (resolucao is null))
);
create index if not exists alertas_central_abertos_idx on public.alertas_central (aberto_em) where fechado_em is null;

alter table public.alertas_central enable row level security;
revoke all on public.alertas_central from public, anon, authenticated;
grant select on public.alertas_central to authenticated;
grant all on public.alertas_central to service_role;
drop policy if exists alertas_central_admin_le on public.alertas_central;
create policy alertas_central_admin_le on public.alertas_central for select to authenticated
  using (public.is_admin());
comment on table public.alertas_central is 'Central da equipe, fatia 4a: os alertas da Saúde e alertas. Abertos até alguém da equipe os fechar com a resolução escrita (no registo de acções).';

create or replace function public.abrir_alerta_central(p_origem text, p_tipo text, p_titulo text, p_detalhe text) returns bigint
language plpgsql security definer set search_path = public
as $f$
declare
  v_id bigint;
begin
  insert into public.alertas_central (origem, tipo, titulo, detalhe)
  values (p_origem, p_tipo, left(p_titulo, 160), left(p_detalhe, 300))
  on conflict (origem) do nothing
  returning id into v_id;
  return v_id;
end;
$f$;
revoke all on function public.abrir_alerta_central(text, text, text, text) from public, anon, authenticated;
grant execute on function public.abrir_alerta_central(text, text, text, text) to service_role;

create or replace function public.fechar_alerta_central(p_autor uuid, p_alerta bigint, p_resolucao text) returns bigint
language plpgsql security definer set search_path = public
as $f$
declare
  r record;
  v_registo bigint;
begin
  select a.id, a.titulo
    into r
    from public.alertas_central a
   where a.id = p_alerta and a.fechado_em is null
   for update;
  if not found then
    raise exception 'o alerta já foi fechado' using errcode = 'P0002';
  end if;
  v_registo := public.registar_acao_equipe(
    p_autor,
    'alerta_fechado',
    'alerta',
    p_alerta::text,
    r.titulo,
    p_resolucao);
  update public.alertas_central
     set fechado_em = now(),
         fechado_por = p_autor,
         resolucao = btrim(p_resolucao)
   where id = p_alerta;
  return v_registo;
end;
$f$;
revoke all on function public.fechar_alerta_central(uuid, bigint, text) from public, anon, authenticated;
grant execute on function public.fechar_alerta_central(uuid, bigint, text) to service_role;

insert into supabase_migrations.schema_migrations (version, name)
select '20261212000403', '0403_alertas_central'
where not exists (select 1 from supabase_migrations.schema_migrations where version = '20261212000403');
commit;
