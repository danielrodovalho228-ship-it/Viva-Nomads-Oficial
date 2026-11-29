-- 0373 (E1261 PR 2, ESPEC-E1261 v18, secções 4.2 e 4.3; PRONTIDAO-E1261-PR2-v6, secções 3.3, 3.9, 3.10 e 4; lote 31;
-- ORDENS-DUET 1388, 1391 e 1412): a resposta do morador, item a item, e o item retirado pelo dono.
--   caucao_desconto_itens.status         : ganha o "retirado" (o registo do coordenador no lote 31).
--   caucao_desconto_itens.retirado_em    : quando o dono o retirou; só o retirado a tem.
--   caucao_desconto_itens.status_antes_retirada : a resposta que o item tinha antes de ser retirado (proposto, aceito ou
--                                          contestado), para o item e o dossiê a mostrarem (leitura 19).
--   caucao_prazos.liberacao_motivo       : ganha o terceiro, descontos_retirados (todos os itens retirados; lote 25).
--   caucao_prazos.respostas_em           : a hora do envio das respostas (um envio só; a hora da contestação).
--   caucao_prazos.lembrete_resposta_em   : o lembrete ao morador (aviso 6), uma vez só, com prova de envio.
--   caucao_prazos.aviso_fim_janela_em    : o aviso do fim da janela (aviso 8), uma vez só, com prova dos dois.
--   e a função responder_descontos_caucao: o envio das respostas, de uma vez, ou nada.
-- O que NÃO faz: não grava nem regrava linha nenhuma (as duas tabelas estão vazias em produção; só a função grava, quando o
-- servidor a chama); não muda a política nem a RLS; não toca no regime antigo. Sem dado pessoal.
-- Rollback: supabase/producao/rollback/0373_rollback.sql (com dado novo, falha sem mudar nada).
-- As regras de hoje são as da 0310, com o nome que o Postgres lhes deu; encontram-se pela definição, para não depender dele.
do $$
declare r record;
begin
  for r in select conname from pg_constraint where conrelid = 'public.caucao_prazos'::regclass and contype = 'c' and pg_get_constraintdef(oid) ilike '%liberacao_motivo%' and pg_get_constraintdef(oid) ilike '%parecer_sem_desconto%' and conname <> 'caucao_prazos_liberacao_motivo_chk' loop
    execute format('alter table public.caucao_prazos drop constraint %I', r.conname);
  end loop;
  if not exists (select 1 from pg_constraint where conname = 'caucao_prazos_liberacao_motivo_chk' and conrelid = 'public.caucao_prazos'::regclass) then
    alter table public.caucao_prazos add constraint caucao_prazos_liberacao_motivo_chk
      check (liberacao_motivo is null or liberacao_motivo in ('silencio', 'parecer_sem_desconto', 'descontos_retirados'));
  end if;
  for r in select conname from pg_constraint where conrelid = 'public.caucao_desconto_itens'::regclass and contype = 'c' and pg_get_constraintdef(oid) ilike '%status%' and pg_get_constraintdef(oid) ilike '%proposto%' and conname <> 'caucao_desconto_itens_status_chk' loop
    execute format('alter table public.caucao_desconto_itens drop constraint %I', r.conname);
  end loop;
  if not exists (select 1 from pg_constraint where conname = 'caucao_desconto_itens_status_chk' and conrelid = 'public.caucao_desconto_itens'::regclass) then
    alter table public.caucao_desconto_itens add constraint caucao_desconto_itens_status_chk
      check (status in ('proposto', 'aceito', 'contestado', 'retirado'));
  end if;
end $$;

alter table public.caucao_desconto_itens
  add column if not exists retirado_em timestamptz,
  add column if not exists status_antes_retirada text;

alter table public.caucao_prazos
  add column if not exists respostas_em timestamptz,
  add column if not exists lembrete_resposta_em timestamptz,
  add column if not exists aviso_fim_janela_em timestamptz;

-- O item retirado tem a hora, e só ele; a resposta anterior é uma das três de antes, e só existe no retirado.
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'caucao_desconto_itens_retirado_chk' and conrelid = 'public.caucao_desconto_itens'::regclass) then
    alter table public.caucao_desconto_itens add constraint caucao_desconto_itens_retirado_chk
      check (
        (status = 'retirado') = (retirado_em is not null)
        and (status_antes_retirada is null or (status = 'retirado' and status_antes_retirada in ('proposto', 'aceito', 'contestado')))
      );
  end if;
end $$;

-- O envio das respostas do morador (PRONTIDAO-E1261-PR2-v6, 3.3 e 3.10; lote 26): de uma vez, ou nada. Confere o prazo
-- (5 × 24 horas da hora do aviso do parecer; sem a hora, o prazo não corre), que é o primeiro envio, e que todos os itens
-- que restam vêm respondidos e ainda por responder. As respostas a itens retirados entretanto descartam-se, e a função
-- devolve-os; com todos retirados, não grava nada. Qualquer outra diferença na lista recusa o envio inteiro. A hora gravada
-- é a de chegada (p_agora). As respostas: [{"id": uuid, "resposta": "aceito" | "contestado", "motivo": texto}].
create or replace function public.responder_descontos_caucao(p_contrato uuid, p_agora timestamptz, p_respostas jsonb)
returns jsonb language plpgsql security definer set search_path = public as $f$
declare
  v_prazo record;
  v_item record;
  v_r jsonb;
  v_ids uuid[] := '{}';
  v_descartados uuid[] := '{}';
  v_ativos int := 0;
  v_aceitos int := 0;
  v_contestados int := 0;
begin
  if p_contrato is null or p_agora is null or p_respostas is null or jsonb_typeof(p_respostas) <> 'array' then
    raise exception 'responder_descontos_caucao: envio incoerente' using errcode = '22023';
  end if;
  for v_r in select * from jsonb_array_elements(p_respostas) loop
    if coalesce(v_r->>'resposta', '') not in ('aceito', 'contestado')
       or (v_r->>'resposta' = 'contestado' and char_length(btrim(coalesce(v_r->>'motivo', ''))) not between 5 and 500) then
      raise exception 'responder_descontos_caucao: resposta incoerente' using errcode = '22023';
    end if;
    if (v_r->>'id')::uuid = any(v_ids) then return jsonb_build_object('ok', false, 'motivo', 'lista_mudada'); end if;
    v_ids := v_ids || (v_r->>'id')::uuid;
  end loop;
  select parecer_em, aviso_parecer_em, respostas_em, devolvida_em into v_prazo from public.caucao_prazos where contrato_id = p_contrato for update;
  if not found or v_prazo.parecer_em is null or v_prazo.devolvida_em is not null then return jsonb_build_object('ok', false, 'motivo', 'sem_parecer'); end if;
  if v_prazo.respostas_em is not null then return jsonb_build_object('ok', false, 'motivo', 'ja_respondido'); end if;
  if v_prazo.aviso_parecer_em is not null and p_agora >= v_prazo.aviso_parecer_em + interval '120 hours' then return jsonb_build_object('ok', false, 'motivo', 'fora_do_prazo'); end if;
  -- A lista: cada resposta é de um item deste contrato; cada item que resta vem respondido, e ainda por responder.
  for v_item in select id, status from public.caucao_desconto_itens where contrato_id = p_contrato for update loop
    if v_item.status = 'retirado' then
      if v_item.id = any(v_ids) then v_descartados := v_descartados || v_item.id; end if;
    else
      v_ativos := v_ativos + 1;
      if not (v_item.id = any(v_ids)) or v_item.status <> 'proposto' then return jsonb_build_object('ok', false, 'motivo', 'lista_mudada'); end if;
    end if;
  end loop;
  if v_ativos = 0 then return jsonb_build_object('ok', false, 'motivo', 'todos_retirados'); end if;
  if cardinality(v_ids) <> v_ativos + cardinality(v_descartados) then return jsonb_build_object('ok', false, 'motivo', 'lista_mudada'); end if;
  for v_r in select * from jsonb_array_elements(p_respostas) loop
    continue when (v_r->>'id')::uuid = any(v_descartados);
    if v_r->>'resposta' = 'aceito' then
      update public.caucao_desconto_itens set status = 'aceito' where id = (v_r->>'id')::uuid and contrato_id = p_contrato;
      v_aceitos := v_aceitos + 1;
    else
      update public.caucao_desconto_itens set status = 'contestado', contestacao_texto = btrim(v_r->>'motivo'), contestado_em = p_agora where id = (v_r->>'id')::uuid and contrato_id = p_contrato;
      v_contestados := v_contestados + 1;
    end if;
  end loop;
  update public.caucao_prazos set respostas_em = p_agora, atualizado_em = p_agora where contrato_id = p_contrato;
  return jsonb_build_object('ok', true, 'aceitos', v_aceitos, 'contestados', v_contestados, 'descartados', to_jsonb(v_descartados));
end;
$f$;
revoke all on function public.responder_descontos_caucao(uuid, timestamptz, jsonb) from public, anon, authenticated;
grant execute on function public.responder_descontos_caucao(uuid, timestamptz, jsonb) to service_role;
