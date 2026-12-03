-- Viva Nomads — rollback da 0381 (E1289): tira cancelar_contrato_pela_equipe e repõe encerrar_contrato tal como a 0380
-- a deixou (sem a guarda das assinaturas: 'nao_assinado' deixa de existir). Nunca roda sozinho.
-- Os contratos já cancelados pela equipe ficam cancelados (estado válido desde a 0196) e os eventos ficam: este script não
-- apaga nem muda contrato, pedido ou evento nenhum. O rollback do código vem junto (a aplicação deixa de chamar a função).
begin;
set local lock_timeout = '5s';
drop function if exists public.cancelar_contrato_pela_equipe(uuid, uuid, uuid);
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
delete from supabase_migrations.schema_migrations where version = '20261203000381';
commit;
