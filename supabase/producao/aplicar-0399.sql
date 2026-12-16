-- Viva Nomads — aplicar 0399 (Central, fatia 2c: a decisão do credenciamento passa pelo registo de acções).
-- Idempotente. Aplicada pela Action quando o PR é mesclado. Cria a função decidir_credenciamento; não mexe em dados.
-- Depende da 0396 (registar_acao_equipe). Rollback: supabase/producao/rollback/0399_rollback.sql.
begin;
set local lock_timeout = '5s';

create or replace function public.decidir_credenciamento(p_autor uuid, p_id uuid, p_de text, p_para text, p_motivo text, p_parceiro uuid, p_criterio text) returns bigint
language plpgsql security definer set search_path = public
as $f$
declare
  r record;
  v_registo bigint;
begin
  if p_para is null or p_para not in ('em_teste', 'ativo', 'descredenciado') then
    raise exception 'decisão de credenciamento desconhecida' using errcode = '22023';
  end if;
  select c.id, c.cidade, c.numero_credenciado, left(coalesce(nullif(btrim(pr.full_name), ''), c.numero_credenciado) || ', ' || c.cidade, 160) as rotulo
    into r
    from public.avaliadores_credenciamento c
    left join public.profiles pr on pr.id = c.user_id
   where c.id = p_id and c.status = p_de
   for update of c;
  if not found then
    raise exception 'o credenciamento já mudou de situação' using errcode = 'P0002';
  end if;
  v_registo := public.registar_acao_equipe(
    p_autor,
    case when p_para = 'descredenciado' then 'credenciamento_recusado' else 'credenciamento_aprovado' end,
    'credenciamento',
    p_id::text,
    r.rotulo,
    case when p_para = 'descredenciado' then p_motivo else null end);
  update public.avaliadores_credenciamento
     set status = p_para,
         motivo = nullif(btrim(p_motivo), ''),
         decidido_por = p_autor,
         decidido_em = now(),
         parceiro_id = coalesce(p_parceiro, parceiro_id),
         criterio_descredenciamento = coalesce(p_criterio, criterio_descredenciamento),
         ativado_em = case when p_de = 'em_teste' and p_para = 'ativo' then now() else ativado_em end
   where id = p_id;
  return v_registo;
end;
$f$;
revoke all on function public.decidir_credenciamento(uuid, uuid, text, text, text, uuid, text) from public, anon, authenticated;
grant execute on function public.decidir_credenciamento(uuid, uuid, text, text, text, uuid, text) to service_role;

insert into supabase_migrations.schema_migrations (version, name)
select '20261212000399', '0399_decisao_credenciamento_central'
where not exists (select 1 from supabase_migrations.schema_migrations where version = '20261212000399');
commit;
