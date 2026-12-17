-- Viva Nomads — aplicar 0398 (Central, fatia 1c: a decisão do documento passa pelo registo de acções).
-- Idempotente. Aplicada pela Action quando o PR é mesclado. Cria a função decidir_documento; não mexe em dados.
-- Depende da 0396 (registar_acao_equipe). Rollback: supabase/producao/rollback/0398_rollback.sql.
begin;
set local lock_timeout = '5s';

create or replace function public.decidir_documento(p_autor uuid, p_qual uuid, p_aprovado boolean, p_motivo text) returns bigint
language plpgsql security definer set search_path = public
as $f$
declare
  r record;
  v_rotulo text;
  v_registo bigint;
  v_linhas integer;
begin
  if p_aprovado is null then
    raise exception 'decisão desconhecida' using errcode = '22023';
  end if;
  select owner_id, property_id, document_path into r
    from public.qualification_checklists
   where id = p_qual and document_status = 'pending'
   for update;
  if not found or r.document_path is null then
    raise exception 'Documento não encontrado na fila' using errcode = 'P0002';
  end if;
  if r.owner_id = p_autor then
    raise exception 'Ninguém revisa o próprio documento' using errcode = '42501';
  end if;
  select left('Documento · ' || coalesce(nullif(btrim(title), ''), 'Anúncio sem título'), 160) into v_rotulo
    from public.properties where id = r.property_id;
  v_registo := public.registar_acao_equipe(
    p_autor,
    case when p_aprovado then 'documento_aprovado' else 'documento_recusado' end,
    'documento',
    p_qual::text,
    coalesce(v_rotulo, 'Documento do proprietário'),
    case when p_aprovado then null else p_motivo end);
  update public.qualification_checklists
     set document_status = case when p_aprovado then 'approved' else 'rejected' end,
         document_review_reason = case when p_aprovado then null else btrim(p_motivo) end,
         document_reviewed_at = now(),
         document_reviewed_by = p_autor
   where owner_id = r.owner_id
     and document_path = r.document_path
     and document_status = 'pending'
     and owner_id <> p_autor
     and property_id is not distinct from r.property_id;
  get diagnostics v_linhas = row_count;
  if v_linhas = 0 then
    raise exception 'Documento não encontrado na fila' using errcode = 'P0002';
  end if;
  return v_registo;
end;
$f$;
revoke all on function public.decidir_documento(uuid, uuid, boolean, text) from public, anon, authenticated;
grant execute on function public.decidir_documento(uuid, uuid, boolean, text) to service_role;

insert into supabase_migrations.schema_migrations (version, name)
select '20261212000398', '0398_decisao_documento_central'
where not exists (select 1 from supabase_migrations.schema_migrations where version = '20261212000398');
commit;
