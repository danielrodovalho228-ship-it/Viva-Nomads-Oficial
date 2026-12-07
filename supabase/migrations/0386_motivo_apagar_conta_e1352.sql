-- E1352 (E1349-b, ORDEM-DUET-2011/2019): o motivo opcional de quem apaga a conta.
-- motivos_apagar_conta guarda SÓ o mês (de Brasília), o motivo (um dos 8) e quantos: nenhuma pessoa, nenhuma hora,
-- nenhum id. Fechada a todos menos ao service_role. apagar_conta ganha p_motivo (default null) e soma +1 na mesma
-- transação, depois das recusas; o caminho "já apagada" devolve antes e não conta; o motivo inválido é ignorado e a
-- conta apaga-se. O motivo NUNCA vai para contas_apagadas (o insert da auditoria fica igual ao da 0385).
-- O corpo parte da 0385 (a última apagar_conta); só entram o parâmetro e o bloco do contador.
-- Nada se apaga por esta migração. Sem comandos que gerem NOTICE (reaplicar é seguro).
-- sobrecarga: public.apagar_conta(uuid) removida

create table if not exists public.motivos_apagar_conta (
  mes date not null,
  motivo text not null check (motivo in ('sem_imovel_na_cidade', 'sem_imovel_para_anunciar', 'taxa_ou_preco', 'outra_plataforma', 'problema_tecnico', 'so_testar', 'outro', 'prefiro_nao_dizer')),
  n int not null default 0,
  primary key (mes, motivo)
);
alter table public.motivos_apagar_conta enable row level security;
revoke all on table public.motivos_apagar_conta from public, anon, authenticated;
grant select, insert, update on table public.motivos_apagar_conta to service_role;

-- Uma só porta: a assinatura antiga sai (o servidor passa a chamar com p_motivo; só com o alvo, vale o default).
drop function if exists public.apagar_conta(uuid);

create or replace function public.apagar_conta(alvo uuid, p_motivo text default null)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  perfil record;
  n jsonb := '{}'::jsonb;
  k int;
  fotos text[] := '{}';
  arquivos jsonb := '[]'::jsonb;
  outras uuid[] := '{}';
  -- PROPOSTA DE TEXTO (E1349 §3): o aviso à outra parte, sem nome.
  aviso constant text := 'Esta conversa foi encerrada: a outra pessoa saiu da Viva Nomads.';
begin
  select id, role, qa_admin, apagada_em into perfil from public.profiles where id = alvo for update;
  if not found then
    raise exception 'CONTA_INEXISTENTE' using errcode = 'P0002';
  end if;
  if perfil.apagada_em is not null then
    -- A repetição depois de uma falha a meio: devolve o que ficou por remover (ORDEM-DUET-1992, correção 1).
    return (
      select jsonb_build_object(
        'ja_apagada', true,
        'arquivos', coalesce(ca.arquivos_pendentes -> 'arquivos', '[]'::jsonb),
        'fotos_anuncio', coalesce(ca.arquivos_pendentes -> 'fotos', '[]'::jsonb),
        -- ORDEM-DUET-1993 (U11): o e-mail final que falhou fica para a repetição.
        'email_final', coalesce((ca.arquivos_pendentes ->> 'email_final')::boolean, false))
        from (select 1) um left join public.contas_apagadas ca on ca.usuario_id = alvo
    );
  end if;
  if perfil.role::text = 'admin' or coalesce(perfil.qa_admin, false) then
    raise exception 'CONTA_DA_EQUIPE' using errcode = 'P0001';
  end if;
  if exists (select 1 from public.pendencias_para_apagar_conta(alvo)) then
    raise exception 'PENDENCIAS' using errcode = 'P0001';
  end if;

  -- Fecha o que está aberto e junta a outra parte (o aviso sai uma vez por pessoa, sem nome).
  with f as (
    update public.leads set status = 'rejected', rejected_at = now(), reject_reason = 'conta_apagada'
     where (tenant_id = alvo or owner_id = alvo) and status in ('new', 'accepted')
    returning case when tenant_id = alvo then owner_id else tenant_id end as outra
  ) select coalesce(array_agg(outra), '{}'), count(*) into outras, k from f;
  n := n || jsonb_build_object('candidaturas_fechadas', k);
  with f as (
    update public.visitas_video set status = 'cancelado', motivo_recusa = 'conta_apagada', atualizado_em = now()
     where (tenant_id = alvo or owner_id = alvo) and status in ('pedido', 'confirmado', 'remarcar')
    returning case when tenant_id = alvo then owner_id else tenant_id end as outra
  ) select outras || coalesce(array_agg(outra), '{}'), count(*) into outras, k from f;
  n := n || jsonb_build_object('visitas_fechadas', k);
  with f as (
    update public.propostas set status = 'expirada', atualizada_em = now()
     where (tenant_id = alvo or owner_id = alvo) and status in ('enviada', 'vista', 'contraproposta', 'aceita')
    returning case when tenant_id = alvo then owner_id else tenant_id end as outra
  ) select outras || coalesce(array_agg(outra), '{}'), count(*) into outras, k from f;
  n := n || jsonb_build_object('propostas_fechadas', k);
  insert into public.avisos (usuario_id, evento, prioridade, titulo)
  select distinct o, 'conversa_encerrada_conta_apagada', 'normal', aviso
    from unnest(outras) o
   where o is not null and o <> alvo;
  get diagnostics k = row_count;
  n := n || jsonb_build_object('avisos_outra_parte', k);

  -- Mensagens das conversas SEM contrato saem; as das conversas com contrato ficam (autor "Conta apagada").
  with com_contrato as (
    select distinct m.conversation_id
      from public.messages m
      join public.contratos c on c.property_id = m.property_id
      join public.properties p on p.id = c.property_id
     where (m.sender_id = alvo or m.receiver_id = alvo)
       and ((c.tenant_id = m.sender_id and p.owner_id = m.receiver_id) or (c.tenant_id = m.receiver_id and p.owner_id = m.sender_id))
  )
  delete from public.messages m
   where (m.sender_id = alvo or m.receiver_id = alvo)
     and m.conversation_id not in (select conversation_id from com_contrato);
  get diagnostics k = row_count;
  n := n || jsonb_build_object('mensagens_apagadas', k);

  -- Anúncios e rascunhos SEM contrato saem (com as fotos); os que têm contrato ficam guardados, fora da busca.
  select coalesce(array_agg(u), '{}') into fotos from (
    select ph.url as u
      from public.property_photos ph
      join public.properties p on p.id = ph.property_id
     where p.owner_id = alvo
       and not exists (select 1 from public.contratos c where c.property_id = p.id)
       and not exists (select 1 from public.contracts c where c.property_id = p.id)
    union
    select f ->> 'url'
      from public.properties p, jsonb_array_elements(coalesce(p.draft_data -> 'photos', '[]'::jsonb)) f
     where p.owner_id = alvo and jsonb_typeof(p.draft_data -> 'photos') = 'array'
       and not exists (select 1 from public.contratos c where c.property_id = p.id)
       and not exists (select 1 from public.contracts c where c.property_id = p.id)
       and f ->> 'url' is not null
  ) x;
  delete from public.properties p
   where p.owner_id = alvo
     and not exists (select 1 from public.contratos c where c.property_id = p.id)
     and not exists (select 1 from public.contracts c where c.property_id = p.id);
  get diagnostics k = row_count;
  n := n || jsonb_build_object('anuncios_apagados', k);
  update public.properties set status = 'paused' where owner_id = alvo and status <> 'paused';
  get diagnostics k = row_count;
  n := n || jsonb_build_object('anuncios_com_contrato_pausados', k);

  -- Documentos de identidade e verificação, salvo os ligados a contrato.
  select arquivos || coalesce(jsonb_agg(jsonb_build_object('bucket', 'triagem-vinculos', 'path', t.path)), '[]'::jsonb)
    into arquivos from public.triagem_vinculos t where t.user_id = alvo and t.path is not null;
  delete from public.triagem_vinculos where user_id = alvo;
  get diagnostics k = row_count;
  n := n || jsonb_build_object('vinculos_apagados', k);
  select arquivos || coalesce(jsonb_agg(jsonb_build_object('bucket', 'inquilino-docs', 'path', d.caminho)), '[]'::jsonb)
    into arquivos from public.documentos_inquilino d
   where d.tenant_id = alvo and d.caminho is not null and d.arquivo_eliminado_em is null
     and (d.lead_id is null or not exists (select 1 from public.contratos c where c.lead_id = d.lead_id));
  delete from public.documentos_inquilino d
   where d.tenant_id = alvo
     and (d.lead_id is null or not exists (select 1 from public.contratos c where c.lead_id = d.lead_id));
  get diagnostics k = row_count;
  n := n || jsonb_build_object('documentos_apagados', k);
  delete from public.tenant_verifications where tenant_id = alvo;
  get diagnostics k = row_count;
  n := n || jsonb_build_object('verificacoes_apagadas', k);

  -- O resto que se apaga já.
  delete from public.favorites where tenant_id = alvo;
  get diagnostics k = row_count;
  n := n || jsonb_build_object('favoritos', k);
  delete from public.buscas_salvas where usuario_id = alvo;
  get diagnostics k = row_count;
  n := n || jsonb_build_object('buscas_salvas', k);
  delete from public.avisos where usuario_id = alvo;
  get diagnostics k = row_count;
  n := n || jsonb_build_object('avisos', k);
  delete from public.pedidos_moradia where inquilino_id = alvo;
  get diagnostics k = row_count;
  n := n || jsonb_build_object('pedidos_moradia', k);
  delete from public.push_tokens where user_id = alvo;
  get diagnostics k = row_count;
  n := n || jsonb_build_object('aparelhos', k);
  update public.eventos set usuario_id = null where usuario_id = alvo;
  get diagnostics k = row_count;
  n := n || jsonb_build_object('eventos_sem_pessoa', k);

  -- O perfil fica só com o nome "Conta apagada" e a data (o e-mail sai no servidor, depois do e-mail final).
  arquivos := arquivos || jsonb_build_array(jsonb_build_object('bucket', 'avatars', 'path', alvo::text || '/avatar.webp'));
  update public.profiles
     set full_name = 'Conta apagada', avatar_url = null, bio = null, cidade = null, idiomas = '{}', phone = null,
         local_trabalho = null, linkedin_url = null, cidade_frase = null, company_name = null, notif_email = false, notif_whatsapp = false,
         notif_categorias_desligadas = array['mensagens', 'lembretes', 'outros', 'sugestoes'], apagada_em = now()
   where id = alvo;

  -- E1352: o motivo opcional, +1 no mês (de Brasília) e no motivo, na MESMA transação. Só um dos 8: o resto é ignorado
  -- e a conta apaga-se. Nunca a pessoa, nunca a hora; e nunca em contas_apagadas.
  if p_motivo in ('sem_imovel_na_cidade', 'sem_imovel_para_anunciar', 'taxa_ou_preco', 'outra_plataforma',
                  'problema_tecnico', 'so_testar', 'outro', 'prefiro_nao_dizer') then
    insert into public.motivos_apagar_conta (mes, motivo, n)
    values (date_trunc('month', now() at time zone 'America/Sao_Paulo')::date, p_motivo, 1)
    on conflict (mes, motivo) do update set n = public.motivos_apagar_conta.n + 1;
  end if;

  insert into public.contas_apagadas (usuario_id, contagens, arquivos_pendentes)
  values (alvo, n, jsonb_build_object('arquivos', arquivos, 'fotos', to_jsonb(fotos), 'email_final', true));
  return jsonb_build_object('contagens', n, 'fotos_anuncio', to_jsonb(fotos), 'arquivos', arquivos);
end;
$$;
revoke all on function public.apagar_conta(uuid, text) from public, anon, authenticated;
grant execute on function public.apagar_conta(uuid, text) to service_role;
