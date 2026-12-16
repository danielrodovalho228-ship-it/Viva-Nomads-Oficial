-- Viva Nomads — aplicar 0397 (Central, fatia 1b: a revisão de anúncios; o anúncio novo vai ao ar com a aprovação da Central).
-- Idempotente. Aplicada pela Action quando o PR é mesclado. Cria a tabela, as duas funções e o gatilho; não mexe em dados.
-- Depende da 0396 (registar_acao_equipe). Rollback: supabase/producao/rollback/0397_rollback.sql.
begin;
set local lock_timeout = '5s';

create table if not exists public.revisoes_anuncio (
  id bigint generated always as identity primary key,
  property_id uuid not null references public.properties(id) on delete cascade,
  owner_id uuid not null,
  enviado_em timestamptz not null default now(),
  estado text not null default 'aguardando',
  motivo text check (motivo is null or char_length(motivo) between 3 and 500),
  decidido_por uuid,
  decidido_em timestamptz,
  constraint revisoes_anuncio_estado_chk check (estado in ('aguardando', 'aprovado', 'devolvido')),
  constraint revisoes_anuncio_motivo_chk check ((estado = 'devolvido') = (motivo is not null)),
  constraint revisoes_anuncio_decisao_chk check ((estado = 'aguardando') = (decidido_em is null and decidido_por is null))
);
create unique index if not exists revisoes_anuncio_uma_a_espera
  on public.revisoes_anuncio (property_id) where estado = 'aguardando';
create index if not exists revisoes_anuncio_fila on public.revisoes_anuncio (enviado_em) where estado = 'aguardando';
create index if not exists revisoes_anuncio_imovel on public.revisoes_anuncio (property_id, id desc);

alter table public.revisoes_anuncio enable row level security;
revoke all on public.revisoes_anuncio from public, anon, authenticated, service_role;
grant select on public.revisoes_anuncio to authenticated, service_role;
drop policy if exists "revisoes_anuncio: dono le as suas" on public.revisoes_anuncio;
create policy "revisoes_anuncio: dono le as suas" on public.revisoes_anuncio
  for select to authenticated using (owner_id = auth.uid());
drop policy if exists "revisoes_anuncio: admin le" on public.revisoes_anuncio;
create policy "revisoes_anuncio: admin le" on public.revisoes_anuncio
  for select to authenticated using (public.is_admin());

create or replace function public.enviar_anuncio_para_revisao(p_property uuid, p_owner uuid) returns bigint
language plpgsql security definer set search_path = public
as $f$
declare
  v_status text;
  v_id bigint;
begin
  select status::text into v_status from public.properties
   where id = p_property and owner_id = p_owner
   for update;
  if not found then
    raise exception 'anúncio não encontrado' using errcode = 'P0002';
  end if;
  if v_status::text <> 'draft' then
    raise exception 'só o anúncio novo vai para a revisão' using errcode = '22023';
  end if;
  select id into v_id from public.revisoes_anuncio
   where property_id = p_property and estado = 'aguardando';
  if found then
    return v_id;
  end if;
  insert into public.revisoes_anuncio (property_id, owner_id) values (p_property, p_owner)
  returning id into v_id;
  return v_id;
end;
$f$;
revoke all on function public.enviar_anuncio_para_revisao(uuid, uuid) from public, anon, authenticated;
grant execute on function public.enviar_anuncio_para_revisao(uuid, uuid) to service_role;

create or replace function public.decidir_revisao_anuncio(p_autor uuid, p_property uuid, p_decisao text, p_motivo text) returns bigint
language plpgsql security definer set search_path = public
as $f$
declare
  r record;
  v_titulo text;
  v_registo bigint;
begin
  if p_decisao is null or p_decisao not in ('aprovar', 'devolver') then
    raise exception 'decisão desconhecida' using errcode = '22023';
  end if;
  select * into r from public.revisoes_anuncio
   where property_id = p_property and estado = 'aguardando'
   for update;
  if not found then
    raise exception 'não há revisão à espera deste anúncio' using errcode = 'P0002';
  end if;
  select left(coalesce(nullif(btrim(title), ''), 'Anúncio sem título'), 160) into v_titulo
    from public.properties where id = p_property;
  if p_decisao = 'aprovar' then
    if public.documento_vigente_status(p_property, r.owner_id) <> 'approved' then
      raise exception 'Documentação do imóvel ainda não aprovada' using errcode = '42501';
    end if;
    v_registo := public.registar_acao_equipe(p_autor, 'anuncio_aprovado', 'anuncio', p_property::text, v_titulo, null);
    update public.properties set status = 'active', draft_data = null where id = p_property and status::text = 'draft';
    if not found then
      raise exception 'o anúncio já não é um rascunho' using errcode = '22023';
    end if;
    update public.revisoes_anuncio
       set estado = 'aprovado', decidido_por = p_autor, decidido_em = now()
     where id = r.id;
  else
    v_registo := public.registar_acao_equipe(p_autor, 'anuncio_devolvido', 'anuncio', p_property::text, v_titulo, p_motivo);
    update public.revisoes_anuncio
       set estado = 'devolvido', motivo = btrim(p_motivo), decidido_por = p_autor, decidido_em = now()
     where id = r.id;
  end if;
  return v_registo;
end;
$f$;
revoke all on function public.decidir_revisao_anuncio(uuid, uuid, text, text) from public, anon, authenticated;
grant execute on function public.decidir_revisao_anuncio(uuid, uuid, text, text) to service_role;

create or replace function public.properties_exige_revisao_central() returns trigger
language plpgsql set search_path = public
as $f$
begin
  if current_user not in ('postgres', 'supabase_admin', 'service_role')
     and ((tg_op = 'INSERT' and new.status::text <> 'draft')
          or (tg_op = 'UPDATE' and old.status::text = 'draft' and new.status::text = 'active'))
  then
    raise exception 'O anúncio novo vai ao ar com a aprovação da Central da Viva.' using errcode = '42501';
  end if;
  return new;
end;
$f$;
drop trigger if exists trg_properties_zz_revisao_central on public.properties;
create trigger trg_properties_zz_revisao_central
  before insert or update of status on public.properties
  for each row execute function public.properties_exige_revisao_central();

insert into supabase_migrations.schema_migrations (version, name)
select '20261212000397', '0397_revisao_anuncios'
where not exists (select 1 from supabase_migrations.schema_migrations where version = '20261212000397');
commit;
