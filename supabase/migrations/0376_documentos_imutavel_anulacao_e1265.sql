-- E1265 (ORDEM-DUET 1462) — a guarda de imutabilidade do documento emitido volta a deixar a anulação e o envio.
-- A 0374 (E1261 PR 3) refez a documentos_fiscais_imutavel a partir de uma forma anterior à 0180: tirou da lista do que
-- pode mudar o "envio", o "anulado_em" e o "anulado_motivo", e a regra da anulação uma vez só. Desde então, a anulação do
-- documento ligado (dentro da anular_pagamento, 0368) dá 42501 e desfaz a operação inteira — a decisão da Central sobre
-- um registro confirmado nunca anula (o VN-000110) —, e a gravação do envio de cada documento emitido também falha.
-- Esta é a função da 0180 com o que a 0374 juntou (o encerramento_contrato_id, que só nasce na emissão e nunca troca).

create or replace function public.documentos_fiscais_imutavel()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if (to_jsonb(new) - array['enviado_em', 'envio', 'contrato_id', 'pagamento_id', 'acerto_id', 'owner_id', 'tenant_id', 'anulado_em', 'anulado_motivo', 'encerramento_contrato_id'])
     is distinct from (to_jsonb(old) - array['enviado_em', 'envio', 'contrato_id', 'pagamento_id', 'acerto_id', 'owner_id', 'tenant_id', 'anulado_em', 'anulado_motivo', 'encerramento_contrato_id'])
     or (new.contrato_id is not null and new.contrato_id is distinct from old.contrato_id)
     or (new.pagamento_id is not null and new.pagamento_id is distinct from old.pagamento_id)
     or (new.acerto_id is not null and new.acerto_id is distinct from old.acerto_id)
     or (new.owner_id is not null and new.owner_id is distinct from old.owner_id)
     or (new.tenant_id is not null and new.tenant_id is distinct from old.tenant_id)
     or (new.encerramento_contrato_id is not null and new.encerramento_contrato_id is distinct from old.encerramento_contrato_id)
     -- anulação: só de "não anulado" para "anulado", uma vez, e não se desfaz (a regra da 0180)
     or (old.anulado_em is not null and (new.anulado_em, new.anulado_motivo) is distinct from (old.anulado_em, old.anulado_motivo))
  then
    raise exception 'documento emitido não pode ser alterado' using errcode = '42501';
  end if;
  return new;
end;
$$;
