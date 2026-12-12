-- 0407 — E1470 F2: "pedir ajuda à Viva" no chamado da estadia com o prazo passado.
-- O histórico da ordem (service_order_eventos) ganha o tipo 'ajuda_pedida' (um por lado, pelo índice único parcial).
-- Só alarga a lista de tipos e cria um índice; nada é apagado.

alter table public.service_order_eventos drop constraint if exists service_order_eventos_tipo_check;
alter table public.service_order_eventos add constraint service_order_eventos_tipo_check
  check (tipo in ('aberto', 'status', 'provisoria', 'reaberta', 'confirmada', 'reclassificada', 'pedido_reclassificacao', 'aviso', 'ajuda_pedida'));

create unique index if not exists service_order_eventos_ajuda_uma_por_lado
  on public.service_order_eventos (service_order_id, papel) where tipo = 'ajuda_pedida';
