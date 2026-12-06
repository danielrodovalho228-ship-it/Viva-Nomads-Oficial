-- Viva Nomads — rollback da 0382 (E1289, acréscimo T). Nunca roda sozinho: o rollback do código vem junto (a aplicação
-- deixa de chamar a função). Desfaz os cancelamentos de taxa: cada cobrança "cancelado" volta ao estado de onde saiu
-- (cancelada_de; a que foi paga depois fica paga), e os eventos "taxa_cancelada" saem (o que descrevem foi desfeito; o
-- check da 0380 não os aceita). Depois refaz os checks da 0058 e da 0380 e tira as colunas e a função.
begin;
set local lock_timeout = '5s';
drop function if exists public.cancelar_taxa_de_cancelado(uuid, uuid, text);
update public.cobrancas_fechamento set status = coalesce(cancelada_de, 'pendente') where status = 'cancelado';
delete from public.contrato_eventos where tipo = 'taxa_cancelada';
alter table public.contrato_eventos drop constraint if exists contrato_eventos_tipo_check;
alter table public.contrato_eventos add constraint contrato_eventos_tipo_check check (tipo in (
  'aditivo_proposto', 'aditivo_aceito', 'aditivo_recusado', 'aditivo_expirado', 'estadia_remarcada',
  'encerramento_pedido', 'contrato_encerrado', 'instrucoes_liberadas', 'ocupantes_apagados',
  'convidado_adicionado', 'convidado_removido', 'convidados_apagados',
  'pagamento_anulado',
  'assinatura_aviso_entrada', 'contrato_cancelado',
  'encerramento_sem_efeito', 'encerramento_arquivado'
));
alter table public.cobrancas_fechamento drop constraint if exists cobrancas_fechamento_status_check;
alter table public.cobrancas_fechamento add constraint cobrancas_fechamento_status_check check (status in ('pendente', 'pago', 'vencido'));
alter table public.cobrancas_fechamento drop constraint if exists cobrancas_fechamento_cancelada_de_check;
alter table public.cobrancas_fechamento drop column if exists cancelada_de;
alter table public.cobrancas_fechamento drop column if exists cancelada_em;
delete from supabase_migrations.schema_migrations where version = '20261203000382';
commit;
