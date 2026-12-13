-- Viva Nomads — aplicar 0411 (Central, fatia 2a: resolver a conversa de atendimento passa pelo registo de acções).
-- Idempotente. Aplicada pela Action quando o PR é mesclado. Cria a função resolver_atendimento; não mexe em dados.
-- Depende da 0396 (registar_acao_equipe). Rollback: supabase/producao/rollback/0411_rollback.sql.
begin;
set local lock_timeout = '5s';

create or replace function public.resolver_atendimento(p_autor uuid, p_chamado uuid, p_detalhe text) returns bigint
language plpgsql security definer set search_path = public
as $f$
declare
  r record;
  v_registo bigint;
begin
  select c.id, c.status, c.numero_publico, c.assunto
    into r
    from public.chamados c
   where c.id = p_chamado
   for update;
  if not found then
    raise exception 'chamado não encontrado' using errcode = 'P0002';
  end if;
  if r.status in ('resolvido', 'encerrado') then
    return null;
  end if;
  v_registo := public.registar_acao_equipe(
    p_autor,
    'atendimento_resolvido',
    'atendimento',
    p_chamado::text,
    left('Chamado ' || r.numero_publico || ' · ' || coalesce(nullif(btrim(r.assunto), ''), 'sem assunto'), 160),
    null);
  update public.chamados
     set status = 'resolvido',
         resolvido_em = now(),
         atualizado_em = now()
   where id = p_chamado;
  insert into public.chamado_eventos (chamado_id, ator_tipo, ator_id, acao, de, para, detalhe)
  values (p_chamado, 'admin', p_autor, 'status', r.status, 'resolvido', p_detalhe);
  return v_registo;
end;
$f$;
revoke all on function public.resolver_atendimento(uuid, uuid, text) from public, anon, authenticated;
grant execute on function public.resolver_atendimento(uuid, uuid, text) to service_role;

insert into supabase_migrations.schema_migrations (version, name)
select '20261212000411', '0411_resolver_atendimento_central'
where not exists (select 1 from supabase_migrations.schema_migrations where version = '20261212000411');
commit;
