-- Viva Nomads — rollback da 0389 (E1419). Nunca roda sozinho: o rollback do código vem junto. Tira os gatilhos e as
-- funções novas, devolve a "Em acerto de saída" cada contrato que a 0389 concluiu (os que têm o evento
-- contrato_concluido) e apaga esses eventos, repõe o check da 0382, a pendencias_para_apagar_conta da 0385 e tira as
-- colunas concluido_em e chaves_entregues_em.
begin;
set local lock_timeout = '5s';
drop trigger if exists trg_e1419_fecho_enc on public.documentos_registro;
drop trigger if exists trg_e1419_fecho_pedido on public.contrato_encerramento_pedidos;
drop trigger if exists trg_e1419_fecho_acerto on public.caucao_acertos;
drop trigger if exists trg_e1419_fecho_prazos on public.caucao_prazos;
drop trigger if exists trg_e1419_fecho_saida on public.conferencias;
drop trigger if exists trg_e1419_fecho_cobranca on public.cobrancas_fechamento;
drop trigger if exists trg_e1419_fecho_contrato on public.contratos;
drop function if exists public.concluir_contrato_pelo_evento();
drop function if exists public.concluir_contrato_se_pronto(uuid);
update public.contratos c set status = 'encerrado_em_acerto'
 where c.status = 'concluido'
   and exists (select 1 from public.contrato_eventos e where e.contrato_id = c.id and e.tipo = 'contrato_concluido');
delete from public.contrato_eventos where tipo = 'contrato_concluido';
alter table public.contrato_eventos drop constraint if exists contrato_eventos_tipo_check;
alter table public.contrato_eventos add constraint contrato_eventos_tipo_check check (tipo in (
  'aditivo_proposto', 'aditivo_aceito', 'aditivo_recusado', 'aditivo_expirado', 'estadia_remarcada',
  'encerramento_pedido', 'contrato_encerrado', 'instrucoes_liberadas', 'ocupantes_apagados',
  'convidado_adicionado', 'convidado_removido', 'convidados_apagados',
  'pagamento_anulado',
  'assinatura_aviso_entrada', 'contrato_cancelado',
  'encerramento_sem_efeito', 'encerramento_arquivado',
  'taxa_cancelada'
));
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

drop function if exists public.contrato_pronto_para_concluir(uuid);
drop function if exists public.caucao_fechada(uuid);
alter table public.contratos drop column if exists concluido_em;
alter table public.conferencias drop column if exists chaves_entregues_em;
delete from supabase_migrations.schema_migrations where version = '20261211000389';
commit;
