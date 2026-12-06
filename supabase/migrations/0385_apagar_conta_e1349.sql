-- E1349 (ORDEM-DUET-1986; especificação resposta-coordenador-05-12-apagar-conta.md): apagar a conta pela própria pessoa.
-- profiles.apagada_em marca a conta apagada; contas_apagadas guarda a auditoria SEM dados pessoais (o id, quando e as
-- contagens). Duas funções do servidor (só service_role):
--   pendencias_para_apagar_conta(alvo) — a lista do que impede (§2), a mesma fonte para a tela e para a função;
--   apagar_conta(alvo) — tudo numa transação (§3): recusa a conta da equipe e a conta com pendências, apaga o que se
--   apaga, fecha o que está aberto com o aviso sem nome à outra parte, marca o perfil "Conta apagada" e grava a auditoria.
--   Devolve as contagens e os arquivos do Storage a remover depois do commit (o banco não apaga arquivos).
-- ORDEM-DUET-1992: a lista dos arquivos por remover fica em contas_apagadas.arquivos_pendentes (bucket e caminho, e as
-- URLs das fotos do anúncio; nenhum dado pessoal); a conta já apagada devolve-a; gravar_arquivos_pendentes (só
-- service_role) tira da lista o que o servidor removeu. Só a parte do banco é uma transação; o resto (e-mail, arquivos,
-- Auth) é idempotente e retomável pela repetição.
-- Conferência do CPF (ORDEM-DUET-1992, decisão 1): a emissão fiscal (src/lib/fiscal/emitir.ts) lê o CPF e o CNPJ do
-- perfil no momento de emitir, por isso ficam no perfil (lista "O que guardamos pelo prazo da lei"); LinkedIn, frase
-- da cidade e empresa saem.
-- O e-mail do perfil e o acesso (Auth) saem no servidor DEPOIS do e-mail final (D8), pelo soft delete do Auth.
-- Nada se apaga em produção por esta migração: as funções só correm a pedido da própria pessoa.
-- A porta antiga: delete_user_account (0050) apagava auth.users em cascata (contratos incluídos) e estava aberta ao
-- authenticated. Fecha-se aqui (revoke); a tela antiga sai no mesmo PR. anonimizar_conta (0049) já era só service_role
-- e deixa de ter chamador no src/. Nenhuma das duas é refeita nem apagada (o desfazer repõe o grant).
-- Sem comandos que gerem NOTICE (reaplicar é seguro).

alter table public.profiles add column if not exists apagada_em timestamptz;

create table if not exists public.contas_apagadas (
  usuario_id uuid primary key,
  apagada_em timestamptz not null default now(),
  contagens jsonb not null default '{}'::jsonb
);
alter table public.contas_apagadas add column if not exists arquivos_pendentes jsonb not null default '{"arquivos": [], "fotos": []}'::jsonb;
alter table public.contas_apagadas enable row level security;
revoke all on table public.contas_apagadas from public, anon, authenticated;
grant select, insert on table public.contas_apagadas to service_role;

revoke execute on function public.delete_user_account() from authenticated;

create or replace function public.pendencias_para_apagar_conta(alvo uuid)
returns table (tipo text, ref_id uuid)
language sql
stable
security definer
set search_path = public
as $$
  with meus as (
    select c.id, c.status, c.garantia
      from public.contratos c
      join public.properties p on p.id = c.property_id
     where c.tenant_id = alvo or p.owner_id = alvo
  )
  -- Contrato ativo, assinado ou à espera de assinatura.
  select 'contrato'::text, m.id from meus m where m.status = 'ativo'
  union all
  -- Caução com devolução, parecer ou disputa em aberto.
  select 'caucao'::text, m.id from meus m
   where m.status = 'encerrado_em_acerto'
      or exists (select 1 from public.caucao_acertos a
                  where a.contrato_id = m.id
                    and (a.status = 'aguardando_confirmacao' or (a.status = 'desconto_contestado' and a.central_decidido_em is null)))
      or exists (select 1 from public.caucao_prazos z
                  where z.contrato_id = m.id and m.garantia = 'caucao' and m.status <> 'cancelado'
                    and ((z.saida_em is not null and z.devolvida_em is null and z.liberacao_integral_em is null)
                         or (z.disputa_movimento_em is not null and z.disputa_saida is null)))
  union all
  -- Taxa ou pagamento pendente.
  select 'pagamento'::text, l.id
    from public.cobrancas_fechamento f
    join public.leads l on l.id = f.lead_id
   where f.status in ('pendente', 'vencido') and (l.tenant_id = alvo or l.owner_id = alvo)
  union all
  select 'pagamento'::text, m.id from meus m
   where m.status <> 'cancelado'
     and exists (select 1 from public.cobranca_mensal_parcelas q
                  where q.contrato_id = m.id and q.confirmado_em is null and q.vence_em <= current_date)
  union all
  -- Pedido de encerramento aberto ou em condução.
  select 'encerramento'::text, e.contrato_id
    from public.contrato_encerramento_pedidos e
   where e.status in ('aberto', 'em_conducao') and e.contrato_id in (select id from meus)
  union all
  -- Chamado aberto.
  select 'chamado'::text, h.id
    from public.chamados h
   where h.usuario_id = alvo and h.status not in ('resolvido', 'encerrado')
$$;
revoke all on function public.pendencias_para_apagar_conta(uuid) from public, anon, authenticated;
grant execute on function public.pendencias_para_apagar_conta(uuid) to service_role;

create or replace function public.apagar_conta(alvo uuid)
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

  insert into public.contas_apagadas (usuario_id, contagens, arquivos_pendentes)
  values (alvo, n, jsonb_build_object('arquivos', arquivos, 'fotos', to_jsonb(fotos), 'email_final', true));
  return jsonb_build_object('contagens', n, 'fotos_anuncio', to_jsonb(fotos), 'arquivos', arquivos);
end;
$$;
revoke all on function public.apagar_conta(uuid) from public, anon, authenticated;
grant execute on function public.apagar_conta(uuid) to service_role;

-- O servidor grava o que ficou por remover depois de tentar (a lista encolhe; vazia, está concluído).
create or replace function public.gravar_arquivos_pendentes(alvo uuid, pendentes jsonb)
returns void
language sql
security definer
set search_path = public
as $$
  update public.contas_apagadas
     set arquivos_pendentes = jsonb_build_object(
           'arquivos', coalesce(pendentes -> 'arquivos', '[]'::jsonb),
           'fotos', coalesce(pendentes -> 'fotos', '[]'::jsonb),
           'email_final', coalesce((pendentes ->> 'email_final')::boolean, false))
   where usuario_id = alvo;
$$;
revoke all on function public.gravar_arquivos_pendentes(uuid, jsonb) from public, anon, authenticated;
grant execute on function public.gravar_arquivos_pendentes(uuid, jsonb) to service_role;
