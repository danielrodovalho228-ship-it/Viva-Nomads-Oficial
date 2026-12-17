-- 0398 (Central da equipe, fatia 1c — mockup central-equipe-sequencia-completa, tela 3 "Documentos", aprovado pelo Daniel
-- em 12/12/2026): a decisão do documento passa pelo registo de acções (0396), na mesma transação.
--   • decidir_documento(autor, qualificação, aprovado, motivo): só o servidor executa. Escreve no registo ANTES de mudar o
--     documento: se o registo recusa (autor que não é admin, recusa sem motivo), o documento não muda.
--   • Decide todas as linhas "em análise" do mesmo documento (mesmo dono, arquivo e imóvel), como moderarDocumento fazia;
--     ninguém decide o próprio documento; nada mudou → erro, e o registo volta atrás com a transação.
--   • Grava os campos de src/lib/data/decisao-documento.ts (montarDecisaoDocumento): estado, motivo, quando e quem.
-- Só cria uma função; não mexe em dados. Idempotente.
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
