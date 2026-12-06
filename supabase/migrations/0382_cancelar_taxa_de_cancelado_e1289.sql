-- 0382 (E1289, acréscimo T — ESPEC-E1289-v4, secção 8; ORDEM-DUET-1674; a decisão do Daniel e a mensagem 91 do
-- coordenador): a taxa de serviço (comissao) do contrato cancelado SEM as duas assinaturas não se cobra, e a cobrança em
-- aberto (pendente ou vencida) cancela-se. Vale para os dois caminhos: o cancelamento pela equipe (0381) e o contrato que
-- morre sem ninguém assinar (0377). A linha da Central passa a "taxas a cancelar": o contrato aparece lá só até a
-- cobrança ser cancelada.
--  1. cobrancas_fechamento: o estado "cancelado", cancelada_em e cancelada_de;
--  2. contrato_eventos: o tipo "taxa_cancelada" (o evento registado no contrato);
--  3. a função cancelar_taxa_de_cancelado(p_contrato, p_autor, p_origem): uma escrita só, que não se repete.
-- O que NÃO faz: não muda cobrança, contrato nem evento nenhum ao aplicar; nunca toca uma taxa paga; não chama o Asaas
-- (a cobrança lá fora fica como está — dúvida Q1 do PR). Sem dado pessoal.
-- Rollback: supabase/producao/rollback/0382_rollback.sql
-- 1. A cobrança da taxa ganha o estado "cancelado" (a check da 0058 era pendente | pago | vencido), a hora e o estado de
--    onde saiu (o rollback devolve cada linha a ele).
alter table public.cobrancas_fechamento add column if not exists cancelada_em timestamptz;
alter table public.cobrancas_fechamento add column if not exists cancelada_de text;
alter table public.cobrancas_fechamento drop constraint if exists cobrancas_fechamento_cancelada_de_check;
alter table public.cobrancas_fechamento add constraint cobrancas_fechamento_cancelada_de_check
  check (cancelada_de is null or cancelada_de in ('pendente', 'vencido'));
alter table public.cobrancas_fechamento drop constraint if exists cobrancas_fechamento_status_check;
alter table public.cobrancas_fechamento add constraint cobrancas_fechamento_status_check
  check (status in ('pendente', 'pago', 'vencido', 'cancelado'));

-- 2. O tipo de evento "taxa_cancelada" na lista fechada de contrato_eventos: os 17 tipos da 0380 e mais este.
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

-- 3. A função: a escrita é UMA só — o update com o filtro do estado na própria escrita (pendente ou vencido). A taxa
--    paga nunca é tocada, também numa corrida com o webhook (o update relê a linha depois da tranca). A segunda corrida
--    não encontra nada em aberto: devolve 'ja_cancelada', sem segundo evento. Só o contrato cancelado SEM as duas
--    assinaturas entra (a decisão do Daniel). Chamada só pelo servidor (service role); as pessoas não a executam.
create or replace function public.cancelar_taxa_de_cancelado(p_contrato uuid, p_autor uuid, p_origem text)
returns text language plpgsql security definer set search_path = public as $f$
declare
  v_status text;
  v_lead uuid;
  v_proposta uuid;
  v_ass_dono timestamptz;
  v_ass_morador timestamptz;
  v_cobranca uuid;
  v_de text;
begin
  if p_origem is null or p_origem not in ('equipe', 'rotina', 'central') then
    raise exception 'cancelar_taxa_de_cancelado: origem inválida' using errcode = '22023';
  end if;
  select status, lead_id, proposta_id, assinado_proprietario_em, assinado_inquilino_em
    into v_status, v_lead, v_proposta, v_ass_dono, v_ass_morador
    from public.contratos where id = p_contrato for update;
  if not found then
    return 'nao_encontrado';
  end if;
  if v_status <> 'cancelado' then
    return 'nao_cancelado';
  end if;
  if v_ass_dono is not null and v_ass_morador is not null then
    return 'assinado';
  end if;
  update public.cobrancas_fechamento
     set status = 'cancelado', cancelada_em = now(), cancelada_de = status
   where tipo = 'comissao' and lead_id = v_lead and proposta_id is not distinct from v_proposta
     and status in ('pendente', 'vencido')
  returning id, cancelada_de into v_cobranca, v_de;
  if v_cobranca is not null then
    insert into public.contrato_eventos (contrato_id, tipo, autor_id, dados)
    values (p_contrato, 'taxa_cancelada', p_autor, jsonb_build_object('cobranca', v_cobranca, 'de', v_de, 'origem', p_origem));
    return 'cancelada';
  end if;
  if exists (select 1 from public.cobrancas_fechamento
              where tipo = 'comissao' and lead_id = v_lead and proposta_id is not distinct from v_proposta and status = 'pago') then
    return 'paga';
  end if;
  if exists (select 1 from public.cobrancas_fechamento
              where tipo = 'comissao' and lead_id = v_lead and proposta_id is not distinct from v_proposta and status = 'cancelado') then
    return 'ja_cancelada';
  end if;
  return 'sem_taxa';
end;
$f$;
revoke all on function public.cancelar_taxa_de_cancelado(uuid, uuid, text) from public, anon, authenticated;
grant execute on function public.cancelar_taxa_de_cancelado(uuid, uuid, text) to service_role;
