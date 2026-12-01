-- 0377 (E1283, lotes 58, 60, 61 e 62 do coordenador; ORDENS-DUET 1577, 1582, 1583 e 1585): o contrato que ninguém assinou
-- até à entrada é cancelado pela rotina, sem dinheiro envolvido.
--  1. Dois tipos novos na lista fechada de contrato_eventos (0198 + 0225 + 0368): "assinatura_aviso_entrada" (a marca do
--     aviso crítico das 24 h, gravada só com prova de envio, uma por parte em falta) e "contrato_cancelado" (o evento do
--     cancelamento, com o motivo). O check é refeito com os mesmos 13 tipos e mais estes dois.
--  2. A função cancelar_contrato_morto: numa transação só, cancela SÓ o contrato ativo com pelo menos uma assinatura vazia
--     (B3c), com a âncora da entrada já passada e SEM dinheiro — nenhum pagamento do bloco não anulado, nenhum acerto de
--     caução, nenhuma taxa de serviço (comissao) PAGA (lote 62: a pendente ou vencida não impede) — e grava o evento.
--     cancelado_por fica vazio: ninguém cancelou, o prazo passou (o ranking da 0196 não penaliza ninguém).
--     As guardas estão na própria escrita: um pagamento ou uma assinatura entre a leitura da rotina e esta escrita ganham.
--     Chamada só pelo servidor (service role); as pessoas não a executam.
-- O que NÃO faz: não muda contrato, evento nem pagamento nenhum ao aplicar; nunca mexe na cobrança da taxa. Sem dado pessoal.
alter table public.contrato_eventos drop constraint if exists contrato_eventos_tipo_check;
alter table public.contrato_eventos add constraint contrato_eventos_tipo_check check (tipo in (
  'aditivo_proposto', 'aditivo_aceito', 'aditivo_recusado', 'aditivo_expirado', 'estadia_remarcada',
  'encerramento_pedido', 'contrato_encerrado', 'instrucoes_liberadas', 'ocupantes_apagados',
  'convidado_adicionado', 'convidado_removido', 'convidados_apagados',
  'pagamento_anulado',
  'assinatura_aviso_entrada', 'contrato_cancelado'
));

create or replace function public.cancelar_contrato_morto(p_contrato uuid, p_ancora timestamptz)
returns boolean language plpgsql security definer set search_path = public as $f$
begin
  if p_ancora is null or now() < p_ancora then
    return false;
  end if;
  update public.contratos c set status = 'cancelado', cancelado_por = null
   where c.id = p_contrato
     and c.status = 'ativo'
     and (c.assinado_proprietario_em is null or c.assinado_inquilino_em is null)
     and not exists (select 1 from public.pagamentos_bloco p where p.contrato_id = c.id and p.anulado_em is null)
     and not exists (select 1 from public.caucao_acertos a where a.contrato_id = c.id)
     and not exists (
       select 1 from public.cobrancas_fechamento f
        where f.tipo = 'comissao' and f.status = 'pago' and f.lead_id = c.lead_id and f.proposta_id is not distinct from c.proposta_id
     );
  if not found then
    return false;
  end if;
  insert into public.contrato_eventos (contrato_id, tipo, autor_id, dados)
  values (p_contrato, 'contrato_cancelado', null, jsonb_build_object('motivo', 'a entrada passou sem as duas assinaturas', 'ancora', p_ancora));
  return true;
end;
$f$;
revoke all on function public.cancelar_contrato_morto(uuid, timestamptz) from public, anon, authenticated;
grant execute on function public.cancelar_contrato_morto(uuid, timestamptz) to service_role;
