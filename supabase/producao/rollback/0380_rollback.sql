-- Viva Nomads — rollback da 0380 (E1260): tira encerrar_contrato, o gatilho do contrato que sai de ativo e o
-- arquivamento; volta os estados do pedido a aberto/em_conducao/concluido, o índice de um aberto ao de antes, a lista de
-- tipos de evento sem "encerramento_sem_efeito" e "encerramento_arquivado", e tira as colunas resolvido_motivo e
-- resolvido_em. Nunca roda sozinho.
-- ATENÇÃO: se já houver pedidos "sem_efeito" ou "arquivado", ou eventos desses dois tipos, o check antigo FALHA e a
-- transação inteira é desfeita — nada muda. Este script não apaga pedido nem evento nenhum.
-- Depois do rollback, a aplicação da 0380 deixa de encontrar encerrar_contrato: o rollback do código vem junto.
begin;
set local lock_timeout = '5s';
drop trigger if exists trg_pedido_encerramento_sem_efeito on public.contratos;
drop function if exists public.pedido_encerramento_sem_efeito_no_contrato();
drop function if exists public.encerrar_contrato(uuid, uuid);
drop function if exists public.arquivar_pedidos_encerramento_parados(timestamptz);
alter table public.contrato_encerramento_pedidos drop constraint if exists contrato_encerramento_pedidos_status_check;
alter table public.contrato_encerramento_pedidos add constraint contrato_encerramento_pedidos_status_check
  check (status in ('aberto', 'em_conducao', 'concluido'));
drop index if exists public.contrato_encerramento_um_aberto;
create unique index if not exists contrato_encerramento_um_aberto on public.contrato_encerramento_pedidos (contrato_id)
  where status <> 'concluido';
alter table public.contrato_eventos drop constraint if exists contrato_eventos_tipo_check;
alter table public.contrato_eventos add constraint contrato_eventos_tipo_check check (tipo in (
  'aditivo_proposto', 'aditivo_aceito', 'aditivo_recusado', 'aditivo_expirado', 'estadia_remarcada',
  'encerramento_pedido', 'contrato_encerrado', 'instrucoes_liberadas', 'ocupantes_apagados',
  'convidado_adicionado', 'convidado_removido', 'convidados_apagados',
  'pagamento_anulado',
  'assinatura_aviso_entrada', 'contrato_cancelado'
));
alter table public.contrato_encerramento_pedidos drop column if exists resolvido_motivo, drop column if exists resolvido_em;
delete from supabase_migrations.schema_migrations where version = '20261202000380';
commit;
