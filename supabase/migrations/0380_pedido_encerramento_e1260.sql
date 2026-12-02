-- E1260 (ORDENS-DUET 1639 e 1641, D1–D5 aprovados): o pedido de encerramento acaba sempre num estado que diz a verdade.
-- Antes: a Central mudava o pedido para "concluido" e só DEPOIS tentava encerrar o contrato — com o contrato já não ativo
-- (o ciclo diário, o contrato morto, a jornada de teste) ou com a escrita a falhar, o pedido ficava concluído sem
-- encerramento nenhum; e o pedido aberto de um contrato fechado por outro caminho ficava na fila para sempre.
--  D1  encerrar_contrato(p_contrato, p_pedido): numa transação só, com o pedido e o contrato bloqueados. Contrato ativo →
--      encerra (encerrado_em_acerto e a hora) e conclui o pedido; já não ativo → não encerra nada e o pedido fica
--      "sem_efeito", com o estado em que o contrato estava e um evento. Sem pedido (a jornada de teste): só o contrato.
--      A aplicação corre as consequências (evento, ENC, conferência, cancelamentos) só quando devolve 'encerrado'.
--  D2  dois estados novos do pedido: "sem_efeito" e "arquivado", com o motivo e a hora (resolvido_motivo, resolvido_em);
--      o índice de um aberto passa a contar só aberto e em condução — o pedido resolvido deixa pedir de novo.
--  D3  o gatilho: o contrato que sai de ativo por outro caminho leva o pedido aberto ou em condução a "sem_efeito", com o
--      motivo "o contrato foi encerrado por outro caminho" e um evento (cobre o ciclo diário, que é SQL).
--  D4  arquivar_pedidos_encerramento_parados(p_agora): aberto ou em condução sem movimento há 90 dias ou mais →
--      "arquivado", com o evento "Pedido de encerramento arquivado: 90 dias sem andamento na Central." Sem aviso às partes.
-- Só o servidor executa as funções. Nenhum pedido nem contrato muda nesta migração.

alter table public.contrato_encerramento_pedidos
  add column if not exists resolvido_motivo text,
  add column if not exists resolvido_em timestamptz;

alter table public.contrato_encerramento_pedidos drop constraint if exists contrato_encerramento_pedidos_status_check;
alter table public.contrato_encerramento_pedidos add constraint contrato_encerramento_pedidos_status_check
  check (status in ('aberto', 'em_conducao', 'concluido', 'sem_efeito', 'arquivado'));

drop index if exists public.contrato_encerramento_um_aberto;
create unique index if not exists contrato_encerramento_um_aberto on public.contrato_encerramento_pedidos (contrato_id)
  where status in ('aberto', 'em_conducao');

alter table public.contrato_eventos drop constraint if exists contrato_eventos_tipo_check;
alter table public.contrato_eventos add constraint contrato_eventos_tipo_check check (tipo in (
  'aditivo_proposto', 'aditivo_aceito', 'aditivo_recusado', 'aditivo_expirado', 'estadia_remarcada',
  'encerramento_pedido', 'contrato_encerrado', 'instrucoes_liberadas', 'ocupantes_apagados',
  'convidado_adicionado', 'convidado_removido', 'convidados_apagados',
  'pagamento_anulado',
  'assinatura_aviso_entrada', 'contrato_cancelado',
  'encerramento_sem_efeito', 'encerramento_arquivado'
));

-- D1. Devolve 'encerrado', 'sem_efeito', 'ja_resolvido' ou 'nao_encontrado'.
create or replace function public.encerrar_contrato(p_contrato uuid, p_pedido uuid)
returns text language plpgsql security definer set search_path = public as $f$
declare
  v_pedido_status text;
  v_pedido_contrato uuid;
  v_contrato_status text;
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

-- D3. O contrato que sai de ativo por outro caminho.
create or replace function public.pedido_encerramento_sem_efeito_no_contrato()
returns trigger language plpgsql security definer set search_path = public as $f$
declare
  v_pedido uuid;
begin
  for v_pedido in
    update public.contrato_encerramento_pedidos
       set status = 'sem_efeito', resolvido_motivo = 'o contrato foi encerrado por outro caminho',
           resolvido_em = now(), atualizado_em = now()
     where contrato_id = new.id and status in ('aberto', 'em_conducao')
    returning id
  loop
    insert into public.contrato_eventos (contrato_id, tipo, dados)
    values (new.id, 'encerramento_sem_efeito', jsonb_build_object('pedido', v_pedido, 'estado', new.status));
  end loop;
  return null;
end;
$f$;
revoke all on function public.pedido_encerramento_sem_efeito_no_contrato() from public, anon, authenticated;
drop trigger if exists trg_pedido_encerramento_sem_efeito on public.contratos;
create trigger trg_pedido_encerramento_sem_efeito
  after update of status on public.contratos
  for each row when (old.status = 'ativo' and new.status is distinct from 'ativo')
  execute function public.pedido_encerramento_sem_efeito_no_contrato();

-- D4. O arquivamento aos 90 dias sem andamento. Devolve quantos arquivou.
create or replace function public.arquivar_pedidos_encerramento_parados(p_agora timestamptz)
returns integer language plpgsql security definer set search_path = public as $f$
declare
  v record;
  v_n integer := 0;
begin
  for v in
    update public.contrato_encerramento_pedidos
       set status = 'arquivado', resolvido_motivo = '90 dias sem andamento na Central', resolvido_em = p_agora
     where status in ('aberto', 'em_conducao') and atualizado_em <= p_agora - interval '90 days'
    returning id, contrato_id
  loop
    insert into public.contrato_eventos (contrato_id, tipo, dados)
    values (v.contrato_id, 'encerramento_arquivado', jsonb_build_object('pedido', v.id, 'texto', 'Pedido de encerramento arquivado: 90 dias sem andamento na Central.'));
    v_n := v_n + 1;
  end loop;
  return v_n;
end;
$f$;
revoke all on function public.arquivar_pedidos_encerramento_parados(timestamptz) from public, anon, authenticated;
grant execute on function public.arquivar_pedidos_encerramento_parados(timestamptz) to service_role;
