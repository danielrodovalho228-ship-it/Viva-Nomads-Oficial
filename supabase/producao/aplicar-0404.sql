-- Viva Nomads — aplicar 0404 (Central, fatia 4c: marcar o atendimento urgente pede o motivo e fica no registo).
-- Idempotente. Aplicada pela Action quando o PR é mesclado. Cria a função marcar_atendimento_urgente; não mexe em dados.
-- Depende da 0396 (registar_acao_equipe). Rollback: supabase/producao/rollback/0404_rollback.sql.
begin;
set local lock_timeout = '5s';

create or replace function public.marcar_atendimento_urgente(p_autor uuid, p_chamado uuid, p_motivo text, p_prazo_primeira timestamptz, p_prazo_resolucao timestamptz) returns bigint
language plpgsql security definer set search_path = public
as $f$
declare
  r record;
  v_registo bigint;
begin
  select c.id, c.numero_publico, c.assunto, c.prioridade
    into r
    from public.chamados c
   where c.id = p_chamado
   for update;
  if not found then
    raise exception 'chamado não encontrado' using errcode = 'P0002';
  end if;
  if r.prioridade = 'p1' then
    return null;
  end if;
  v_registo := public.registar_acao_equipe(
    p_autor,
    'item_marcado_urgente',
    'atendimento',
    p_chamado::text,
    left('Chamado ' || r.numero_publico || ' · ' || coalesce(nullif(btrim(r.assunto), ''), 'sem assunto'), 160),
    p_motivo);
  update public.chamados
     set prioridade = 'p1',
         prazo_primeira_resposta = p_prazo_primeira,
         prazo_resolucao = p_prazo_resolucao,
         atualizado_em = now()
   where id = p_chamado;
  insert into public.chamado_eventos (chamado_id, ator_tipo, ator_id, acao, de, para, detalhe)
  values (p_chamado, 'admin', p_autor, 'prioridade', r.prioridade, 'p1', left(btrim(p_motivo), 500));
  return v_registo;
end;
$f$;
revoke all on function public.marcar_atendimento_urgente(uuid, uuid, text, timestamptz, timestamptz) from public, anon, authenticated;
grant execute on function public.marcar_atendimento_urgente(uuid, uuid, text, timestamptz, timestamptz) to service_role;

insert into supabase_migrations.schema_migrations (version, name)
select '20261212000404', '0404_atendimento_urgente_central'
where not exists (select 1 from supabase_migrations.schema_migrations where version = '20261212000404');
commit;
