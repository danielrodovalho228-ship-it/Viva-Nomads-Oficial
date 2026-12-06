-- Viva Nomads — rollback da 0377 (E1283): tira a função cancelar_contrato_morto e volta a lista de tipos de evento do
-- contrato sem "assinatura_aviso_entrada" e "contrato_cancelado". Nunca roda sozinho.
-- ATENÇÃO: se já houver eventos desses dois tipos gravados, o check antigo FALHA e a transação inteira é desfeita — nada
-- muda. Este script não apaga evento nenhum nem devolve contrato nenhum ao estado ativo: um contrato já cancelado fica.
begin;
set local lock_timeout = '5s';
drop function if exists public.cancelar_contrato_morto(uuid, timestamptz);
drop function if exists public.remarcar_bloco_por_assinar(uuid, date, date);
alter table public.contrato_eventos drop constraint if exists contrato_eventos_tipo_check;
alter table public.contrato_eventos add constraint contrato_eventos_tipo_check check (tipo in (
  'aditivo_proposto', 'aditivo_aceito', 'aditivo_recusado', 'aditivo_expirado', 'estadia_remarcada',
  'encerramento_pedido', 'contrato_encerrado', 'instrucoes_liberadas', 'ocupantes_apagados',
  'convidado_adicionado', 'convidado_removido', 'convidados_apagados',
  'pagamento_anulado'
));
delete from supabase_migrations.schema_migrations where version = '20261201000377';
commit;
