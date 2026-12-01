-- Viva Nomads — aplicar 0377 (E1283: o contrato morto é cancelado — dois tipos de evento e a função cancelar_contrato_morto).
-- Idempotente. Aplicada pela Action quando o PR é mesclado. Não muda contrato, evento nem pagamento nenhum.
-- Rollback: supabase/producao/rollback/0377_rollback.sql.
begin;
set local lock_timeout = '5s';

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

insert into supabase_migrations.schema_migrations (version, name)
select '20261201000377', '0377_contrato_morto_e1283'
where not exists (select 1 from supabase_migrations.schema_migrations where version = '20261201000377');
commit;
