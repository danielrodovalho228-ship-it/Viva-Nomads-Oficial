-- 0389 (E1419 — ORDEM-DUET-2386, validado pelo coordenador na mensagem 127): o fecho do contrato.
-- "Em acerto de saída" (encerrado_em_acerto) não é estado final, e a caução devolvida e confirmada nunca é pendência.
-- Antes, nenhum caminho levava o contrato a "concluido" (a regra existia só em src/lib/vistorias.ts, sem chamador), e a
-- leitura das pendências de apagar a conta (0385) contava como caução em aberto TODO o contrato em acerto.
--  1. contratos.concluido_em: a data e hora da conclusão (a transição fica registada; também em contrato_eventos).
--  2. conferencias.chaves_entregues_em: a data da entrega das chaves, opcional, preenchida na conferência de saída e
--     mostrada no termo. NÃO é condição de concluir (até a Dra. Beatriz dizer como fica o modelo do termo).
--  3. contrato_eventos: o tipo "contrato_concluido" (os 18 tipos da 0382 e mais este).
--  4. caucao_fechada(contrato): sem caução (seguro-fiança) ou com a devolução fechada — nos prazos (devolvida_em) ou,
--     sem a linha dos prazos, pelo acerto mais recente confirmado (devolvida_integral ou desconto_confirmado).
--  5. contrato_pronto_para_concluir(contrato): em acerto + ENC válido com a referência certa (o pedido concluído único;
--     sem pedido, o contrato) + sem conferência de saída aberta + caução fechada + nenhuma taxa de serviço (comissao)
--     pendente ou vencida. Chamado aberto não impede concluir.
--  6. concluir_contrato_se_pronto(contrato): a transição, UMA escrita com o filtro do estado na própria escrita;
--     repetir não muda nada. Os gatilhos (7) chamam-na no último evento, seja ele qual for.
--  7. Os gatilhos: ENC emitido, pedido de encerramento concluído, acerto da caução, prazos da caução, conferência de
--     saída, cobrança do fechamento e o próprio contrato a entrar em acerto. Uma falha do fecho NUNCA derruba a escrita
--     de origem (fica um aviso no log do banco).
--  8. pendencias_para_apagar_conta, refeita a partir da 0385 (a 0385 não se toca):
--     - a caução: o contrato em acerto só conta se a caução NÃO estiver fechada (as outras duas condições ficam iguais);
--     - a cobrança do fechamento: só a taxa de serviço (tipo comissao). A linha tipo "contrato" é a reserva da geração
--       do documento do contrato (0056/0353, fechamento-servidor.ts): nunca é paga nem cancelada, ficava "pendente"
--       para sempre e travava o apagar de toda a conta com contrato.
--  9. A correção dos contratos já presos: cada contrato em acerto passa pela mesma função (nunca à mão). Em produção,
--     a contagem só de leitura de 11/12/2026 deu 0.
-- O que NÃO faz: não muda chamados (o E1349 fica como está), não chama o Asaas, não apaga nada. Sem dado pessoal.
-- Rollback: supabase/producao/rollback/0389_rollback.sql
--
-- base: public.pendencias_para_apagar_conta(uuid) ← 0385 sha256:85d63ec0c9bb
-- chamadores: public.pendencias_para_apagar_conta(uuid) ← apagar_conta, rpc:src/lib/conta/apagar-conta-servidor.ts, rpc:src/lib/data/apagar-conta-actions.ts
-- remove: public.pendencias_para_apagar_conta(uuid) "where m.status = 'encerrado_em_acerto'" — E1419: o contrato em acerto só conta com a caução por fechar (a caução devolvida e confirmada nunca é pendência)
-- remove: public.pendencias_para_apagar_conta(uuid) "where f.status in ('pendente', 'vencido') and (l.tenant_id = alvo or l.owner_id = alvo)" — E1419: só a taxa de serviço (comissao) é cobrança; a linha "contrato" é a reserva do documento

-- 1 e 2. As colunas novas.
alter table public.contratos add column if not exists concluido_em timestamptz;
alter table public.conferencias add column if not exists chaves_entregues_em date;

-- 3. O tipo de evento "contrato_concluido" na lista fechada de contrato_eventos.
alter table public.contrato_eventos drop constraint if exists contrato_eventos_tipo_check;
alter table public.contrato_eventos add constraint contrato_eventos_tipo_check check (tipo in (
  'aditivo_proposto', 'aditivo_aceito', 'aditivo_recusado', 'aditivo_expirado', 'estadia_remarcada',
  'encerramento_pedido', 'contrato_encerrado', 'instrucoes_liberadas', 'ocupantes_apagados',
  'convidado_adicionado', 'convidado_removido', 'convidados_apagados',
  'pagamento_anulado',
  'assinatura_aviso_entrada', 'contrato_cancelado',
  'encerramento_sem_efeito', 'encerramento_arquivado',
  'taxa_cancelada',
  'contrato_concluido'
));

-- 4. A caução fechada.
create or replace function public.caucao_fechada(p_contrato uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce((
    select coalesce(c.garantia, 'caucao') <> 'caucao'
        or exists (select 1 from public.caucao_prazos z where z.contrato_id = c.id and z.devolvida_em is not null)
        or (not exists (select 1 from public.caucao_prazos z where z.contrato_id = c.id)
            and coalesce((select a.status from public.caucao_acertos a where a.contrato_id = c.id
                           order by a.created_at desc, a.id desc limit 1), '') in ('devolvida_integral', 'desconto_confirmado'))
      from public.contratos c
     where c.id = p_contrato
  ), false)
$$;
revoke all on function public.caucao_fechada(uuid) from public, anon, authenticated;
grant execute on function public.caucao_fechada(uuid) to service_role;

-- 5. O contrato pronto para concluir.
create or replace function public.contrato_pronto_para_concluir(p_contrato uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  with c as (
    select id, status, lead_id, proposta_id from public.contratos where id = p_contrato
  ), ped as (
    select array_agg(e.id) as ids from public.contrato_encerramento_pedidos e
     where e.contrato_id = p_contrato and e.status = 'concluido'
  )
  select coalesce((
    select c.status = 'encerrado_em_acerto'
       and coalesce(array_length(ped.ids, 1), 0) <= 1
       and exists (select 1 from public.documentos_registro d
                    where d.prefixo = 'ENC' and d.status = 'valido'
                      and ((ped.ids is not null and d.ref_tabela = 'contrato_encerramento_pedidos' and d.ref_id = ped.ids[1])
                        or (ped.ids is null and d.ref_tabela = 'contratos' and d.ref_id = c.id)))
       and not exists (select 1 from public.conferencias s
                        where s.contrato_id = c.id and s.tipo = 'saida' and s.fechada_em is null)
       and public.caucao_fechada(c.id)
       and not exists (select 1 from public.cobrancas_fechamento f
                        where f.tipo = 'comissao' and f.status in ('pendente', 'vencido')
                          and c.lead_id is not null and f.lead_id = c.lead_id
                          and f.proposta_id is not distinct from c.proposta_id)
      from c, ped
  ), false)
$$;
revoke all on function public.contrato_pronto_para_concluir(uuid) from public, anon, authenticated;
grant execute on function public.contrato_pronto_para_concluir(uuid) to service_role;

-- 6. A transição: uma escrita só, com o filtro do estado; a segunda corrida não encontra nada (sem segundo evento).
create or replace function public.concluir_contrato_se_pronto(p_contrato uuid)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_agora timestamptz := now();
begin
  if p_contrato is null or not public.contrato_pronto_para_concluir(p_contrato) then
    return false;
  end if;
  update public.contratos set status = 'concluido', concluido_em = v_agora
   where id = p_contrato and status = 'encerrado_em_acerto';
  if not found then
    return false;
  end if;
  insert into public.contrato_eventos (contrato_id, tipo, autor_id, dados)
  values (p_contrato, 'contrato_concluido', null, jsonb_build_object('concluido_em', v_agora));
  return true;
end;
$$;
revoke all on function public.concluir_contrato_se_pronto(uuid) from public, anon, authenticated;
grant execute on function public.concluir_contrato_se_pronto(uuid) to service_role;

-- 7. Os gatilhos: o último evento, seja ele qual for, conclui. Uma falha aqui não derruba a escrita de origem.
create or replace function public.concluir_contrato_pelo_evento()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_contrato uuid;
begin
  begin
    if tg_table_name = 'documentos_registro' then
      if new.prefixo = 'ENC' and new.status = 'valido' then
        if new.ref_tabela = 'contratos' then
          perform public.concluir_contrato_se_pronto(new.ref_id);
        elsif new.ref_tabela = 'contrato_encerramento_pedidos' then
          select e.contrato_id into v_contrato from public.contrato_encerramento_pedidos e where e.id = new.ref_id;
          perform public.concluir_contrato_se_pronto(v_contrato);
        end if;
      end if;
    elsif tg_table_name = 'conferencias' then
      if new.tipo = 'saida' then
        perform public.concluir_contrato_se_pronto(new.contrato_id);
      end if;
    elsif tg_table_name = 'cobrancas_fechamento' then
      for v_contrato in
        select c.id from public.contratos c
         where c.status = 'encerrado_em_acerto' and c.lead_id = new.lead_id
           and c.proposta_id is not distinct from new.proposta_id
      loop
        perform public.concluir_contrato_se_pronto(v_contrato);
      end loop;
    elsif tg_table_name = 'contratos' then
      if new.status = 'encerrado_em_acerto' then
        perform public.concluir_contrato_se_pronto(new.id);
      end if;
    else
      -- caucao_acertos, caucao_prazos e contrato_encerramento_pedidos: a linha leva o contrato.
      perform public.concluir_contrato_se_pronto(new.contrato_id);
    end if;
  exception when others then
    raise warning 'E1419: o fecho do contrato não correu (%): %', tg_table_name, sqlerrm;
  end;
  return null;
end;
$$;
revoke all on function public.concluir_contrato_pelo_evento() from public, anon, authenticated;

drop trigger if exists trg_e1419_fecho_enc on public.documentos_registro;
create trigger trg_e1419_fecho_enc
  after insert or update of status on public.documentos_registro
  for each row when (new.prefixo = 'ENC')
  execute function public.concluir_contrato_pelo_evento();

drop trigger if exists trg_e1419_fecho_pedido on public.contrato_encerramento_pedidos;
create trigger trg_e1419_fecho_pedido
  after update of status on public.contrato_encerramento_pedidos
  for each row when (new.status = 'concluido')
  execute function public.concluir_contrato_pelo_evento();

drop trigger if exists trg_e1419_fecho_acerto on public.caucao_acertos;
create trigger trg_e1419_fecho_acerto
  after insert or update on public.caucao_acertos
  for each row
  execute function public.concluir_contrato_pelo_evento();

drop trigger if exists trg_e1419_fecho_prazos on public.caucao_prazos;
create trigger trg_e1419_fecho_prazos
  after insert or update of devolvida_em on public.caucao_prazos
  for each row
  execute function public.concluir_contrato_pelo_evento();

drop trigger if exists trg_e1419_fecho_saida on public.conferencias;
create trigger trg_e1419_fecho_saida
  after insert or update of fechada_em on public.conferencias
  for each row when (new.tipo = 'saida')
  execute function public.concluir_contrato_pelo_evento();

drop trigger if exists trg_e1419_fecho_cobranca on public.cobrancas_fechamento;
create trigger trg_e1419_fecho_cobranca
  after update of status on public.cobrancas_fechamento
  for each row when (new.tipo = 'comissao')
  execute function public.concluir_contrato_pelo_evento();

drop trigger if exists trg_e1419_fecho_contrato on public.contratos;
create trigger trg_e1419_fecho_contrato
  after update of status on public.contratos
  for each row when (new.status = 'encerrado_em_acerto' and old.status is distinct from 'encerrado_em_acerto')
  execute function public.concluir_contrato_pelo_evento();

-- 8. A leitura das pendências de apagar a conta, refeita da 0385.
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
  -- Caução com devolução, parecer ou disputa em aberto. E1419: o contrato em acerto com a caução fechada não conta.
  select 'caucao'::text, m.id from meus m
   where (m.status = 'encerrado_em_acerto' and not public.caucao_fechada(m.id))
      or exists (select 1 from public.caucao_acertos a
                  where a.contrato_id = m.id
                    and (a.status = 'aguardando_confirmacao' or (a.status = 'desconto_contestado' and a.central_decidido_em is null)))
      or exists (select 1 from public.caucao_prazos z
                  where z.contrato_id = m.id and m.garantia = 'caucao' and m.status <> 'cancelado'
                    and ((z.saida_em is not null and z.devolvida_em is null and z.liberacao_integral_em is null)
                         or (z.disputa_movimento_em is not null and z.disputa_saida is null)))
  union all
  -- Taxa ou pagamento pendente. E1419: só a taxa de serviço; a linha "contrato" é a reserva do documento, não cobrança.
  select 'pagamento'::text, l.id
    from public.cobrancas_fechamento f
    join public.leads l on l.id = f.lead_id
   where f.tipo = 'comissao' and f.status in ('pendente', 'vencido') and (l.tenant_id = alvo or l.owner_id = alvo)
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

-- 9. Os contratos já presos em acerto passam pela mesma função (idempotente; nunca à mão).
select public.concluir_contrato_se_pronto(c.id) from public.contratos c where c.status = 'encerrado_em_acerto';
