-- 0381 (E1289; ESPEC-E1289-v3; ORDENS-DUET 1646, 1658, 1665, 1668 e 1669): o contrato que ainda não foi assinado pelas
-- duas partes é CANCELADO pela equipe, nunca encerrado.
--  1. encerrar_contrato (0380) refeita: lê também as duas assinaturas e, sem as duas, devolve 'nao_assinado' sem mexer em
--     nada (nem o contrato, nem o pedido, nem evento). Nenhuma linha do corpo da 0380 sai; o gatilho não se toca.
--  2. cancelar_contrato_pela_equipe(p_contrato, p_pedido, p_autor), nova: com o contrato e o pedido bloqueados (contrato
--     primeiro), devolve 'nao_encontrado', 'ja_resolvido', 'nao_ativo', 'assinado' ou 'com_dinheiro' sem escrever nada;
--     senão o pedido conclui com o motivo (D-A), o contrato passa a 'cancelado' por 'admin', grava-se o evento
--     contrato_cancelado com o autor e o motivo, e devolve 'cancelado'.
-- Só o servidor executa as duas funções. Nenhum contrato, pedido ou evento muda nesta migração.
-- base: public.encerrar_contrato(uuid, uuid) ← 0380 sha256:a30fb2e8074d
-- chamadores: public.encerrar_contrato(uuid, uuid) ← rpc:src/lib/estadia/encerramento-servidor.ts

-- 1. encerrar_contrato: sem as duas assinaturas, 'nao_assinado'.
create or replace function public.encerrar_contrato(p_contrato uuid, p_pedido uuid)
returns text language plpgsql security definer set search_path = public as $f$
declare
  v_pedido_status text;
  v_pedido_contrato uuid;
  v_contrato_status text;
  v_ass_dono timestamptz;
  v_ass_morador timestamptz;
begin
  -- O contrato bloqueia PRIMEIRO, na mesma ordem do gatilho e do outro caminho (contrato → pedido): sem a inversão, a
  -- conclusão pela Central e um update do contrato ao mesmo tempo não morrem por deadlock (fecho da Pista 3, PR 4310).
  perform 1 from public.contratos where id = p_contrato for update;
  if p_pedido is not null then
    select status, contrato_id into v_pedido_status, v_pedido_contrato
      from public.contrato_encerramento_pedidos where id = p_pedido for update;
    if not found or v_pedido_contrato <> p_contrato then
      return 'nao_encontrado';
    end if;
    if v_pedido_status not in ('aberto', 'em_conducao') then
      return 'ja_resolvido';
    end if;
  end if;
  select status into v_contrato_status from public.contratos where id = p_contrato for update;
  if not found then
    return 'nao_encontrado';
  end if;
  if v_contrato_status <> 'ativo' then
    if p_pedido is not null then
      update public.contrato_encerramento_pedidos
         set status = 'sem_efeito', resolvido_motivo = 'o contrato já não estava ativo: ' || v_contrato_status,
             resolvido_em = now(), atualizado_em = now()
       where id = p_pedido;
      insert into public.contrato_eventos (contrato_id, tipo, dados)
      values (p_contrato, 'encerramento_sem_efeito', jsonb_build_object('pedido', p_pedido, 'estado', v_contrato_status));
    end if;
    return 'sem_efeito';
  end if;
  -- E1289: o contrato que ainda não foi assinado pelas duas partes não se encerra — cancela-se (cancelar_contrato_pela_
  -- equipe, chamada pela Central e pela jornada). Aqui nada muda: nem o contrato, nem o pedido, nem evento.
  select assinado_proprietario_em, assinado_inquilino_em into v_ass_dono, v_ass_morador
    from public.contratos where id = p_contrato;
  if v_ass_dono is null or v_ass_morador is null then
    return 'nao_assinado';
  end if;
  -- O pedido conclui ANTES de o contrato mudar: o gatilho (D3) só toca pedidos ainda abertos ou em condução.
  if p_pedido is not null then
    update public.contrato_encerramento_pedidos
       set status = 'concluido', resolvido_em = now(), atualizado_em = now()
     where id = p_pedido;
  end if;
  update public.contratos set status = 'encerrado_em_acerto', encerrado_em = now() where id = p_contrato;
  return 'encerrado';
end;
$f$;
revoke all on function public.encerrar_contrato(uuid, uuid) from public, anon, authenticated;
grant execute on function public.encerrar_contrato(uuid, uuid) to service_role;

-- 2. O cancelamento pela equipe.
create or replace function public.cancelar_contrato_pela_equipe(p_contrato uuid, p_pedido uuid, p_autor uuid)
returns text language plpgsql security definer set search_path = public as $f$
declare
  v_status text;
  v_ass_dono timestamptz;
  v_ass_morador timestamptz;
  v_lead uuid;
  v_proposta uuid;
  v_pedido_status text;
  v_pedido_contrato uuid;
begin
  -- As trancas na ordem da 0380 e do gatilho: o contrato primeiro, depois o pedido (sem deadlock — lição do 4310).
  select status, assinado_proprietario_em, assinado_inquilino_em, lead_id, proposta_id
    into v_status, v_ass_dono, v_ass_morador, v_lead, v_proposta
    from public.contratos where id = p_contrato for update;
  if not found then
    return 'nao_encontrado';
  end if;
  if p_pedido is not null then
    select status, contrato_id into v_pedido_status, v_pedido_contrato
      from public.contrato_encerramento_pedidos where id = p_pedido for update;
    if not found or v_pedido_contrato <> p_contrato then
      return 'nao_encontrado';
    end if;
    if v_pedido_status not in ('aberto', 'em_conducao') then
      return 'ja_resolvido';
    end if;
  end if;
  if v_status <> 'ativo' then
    return 'nao_ativo';
  end if;
  if v_ass_dono is not null and v_ass_morador is not null then
    return 'assinado';
  end if;
  -- O dinheiro, com a regra da 0377: um pagamento não anulado, um acerto de caução, ou a taxa de serviço paga da mesma
  -- candidatura e proposta. Com dinheiro, nada muda: a equipe trata na Central.
  if exists (select 1 from public.pagamentos_bloco where contrato_id = p_contrato and anulado_em is null)
     or exists (select 1 from public.caucao_acertos where contrato_id = p_contrato)
     or exists (select 1 from public.cobrancas_fechamento
                 where tipo = 'comissao' and status = 'pago' and lead_id = v_lead
                   and proposta_id is not distinct from v_proposta) then
    return 'com_dinheiro';
  end if;
  -- D-A: o pedido conclui com o motivo ANTES de o contrato mudar (o gatilho da 0380 só toca pedidos ainda abertos).
  if p_pedido is not null then
    update public.contrato_encerramento_pedidos
       set status = 'concluido', resolvido_motivo = 'cancelado pela equipe antes das assinaturas',
           resolvido_em = now(), atualizado_em = now()
     where id = p_pedido;
  end if;
  update public.contratos set status = 'cancelado', cancelado_por = 'admin' where id = p_contrato;
  insert into public.contrato_eventos (contrato_id, tipo, autor_id, dados)
  values (p_contrato, 'contrato_cancelado', p_autor,
          jsonb_build_object('motivo', 'cancelado pela equipe antes das assinaturas', 'pedido', p_pedido));
  return 'cancelado';
end;
$f$;
revoke all on function public.cancelar_contrato_pela_equipe(uuid, uuid, uuid) from public, anon, authenticated;
grant execute on function public.cancelar_contrato_pela_equipe(uuid, uuid, uuid) to service_role;
