-- 0423 — §39(3) (decisões do coordenador de 17/12/2026): a tela 6 do acerto entra na máquina da devolução da E1248, sem
-- a chave CAUCAO_PRAZOS_ATIVA. Na devolução com desconto, cada valor descontado aponta para um item da vistoria de saída.
--  1. caucao_acerto_itens: acerto, contrato, item da vistoria (conferencia_itens) e valor. As partes leem; só a função grava.
--  2. Imutável (nem o service_role muda ou apaga); a cascata do contrato é a única saída.
--  3. registrar_devolucao_com_itens_e1248: grava o acerto e os itens juntos; desconto sem item é recusado.
-- O regime dos itens da E1261 (caucao_desconto_itens, atrás da chave) não é tocado: fica estacionado.
-- Idempotente e sem NOTICE. Sem dados pessoais. Produção: supabase/producao/aplicar-0423.sql (Action no merge).
-- Rollback: supabase/producao/rollback/0423_rollback.sql.
-- 1. Os itens do desconto de uma devolução: cada um aponta para um item da vistoria de saída.
do $$
begin
  if to_regclass('public.caucao_acerto_itens') is null then
    create table public.caucao_acerto_itens (
      id uuid primary key default gen_random_uuid(),
      acerto_id uuid not null references public.caucao_acertos (id) on delete cascade,
      contrato_id uuid not null references public.contratos (id) on delete cascade,
      item_id uuid not null references public.conferencia_itens (id) on delete cascade,
      valor numeric(12, 2) not null check (valor > 0),
      criado_em timestamptz not null default now(),
      unique (acerto_id, item_id)
    );
    create index caucao_acerto_itens_contrato_idx on public.caucao_acerto_itens (contrato_id);
    create index caucao_acerto_itens_item_idx on public.caucao_acerto_itens (item_id);
  end if;
end;
$$;
comment on table public.caucao_acerto_itens is '§39(3): os descontos de uma devolução da caução na máquina da E1248, um por item da vistoria de saída. Só a função registrar_devolucao_com_itens_e1248 grava; as partes leem. Imutável.';

alter table public.caucao_acerto_itens enable row level security;
revoke all on public.caucao_acerto_itens from anon, authenticated;
grant select on public.caucao_acerto_itens to authenticated;
do $$
begin
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'caucao_acerto_itens' and policyname = 'caucao_acerto_itens: as partes leem') then
    create policy "caucao_acerto_itens: as partes leem" on public.caucao_acerto_itens for select to authenticated using (public.pode_ver_contrato(contrato_id));
  end if;
end;
$$;

-- 2. Imutável: nem update nem delete (nem pelo service_role); a cascata do contrato e do acerto é a única saída.
create or replace function public.caucao_acerto_itens_imutavel() returns trigger
language plpgsql set search_path = public as $$
begin
  if tg_op in ('UPDATE', 'DELETE') and pg_trigger_depth() = 1 then
    raise exception 'O item do desconto da caução não pode ser alterado.' using errcode = '42501';
  end if;
  return coalesce(new, old);
end;
$$;
do $$
begin
  if not exists (select 1 from pg_trigger where tgname = 'caucao_acerto_itens_imutavel' and tgrelid = 'public.caucao_acerto_itens'::regclass) then
    create trigger caucao_acerto_itens_imutavel before update or delete on public.caucao_acerto_itens
      for each row execute function public.caucao_acerto_itens_imutavel();
  end if;
end;
$$;

-- 3. O registo da devolução com desconto: o acerto e os itens juntos, numa transação. Desconto sem item é recusado; o
--    item é da vistoria de saída deste contrato e tem foto; um item uma vez só; cada valor maior que zero; a soma dos
--    itens é a caução menos o devolvido, ao centavo. As outras regras (contrato encerrado, caução, disputa aberta, data,
--    meio) são as do servidor (regraDevolucao), que chama esta função só depois delas.
create or replace function public.registrar_devolucao_com_itens_e1248(
  p_contrato uuid, p_caucao numeric, p_valor numeric, p_data date, p_meio text, p_registrado_por uuid, p_itens jsonb
) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_conf uuid;
  v_id uuid;
  v_n int;
  v_distintos int;
  v_validos int;
  v_soma bigint;
  v_minimo numeric;
begin
  if p_itens is null or jsonb_typeof(p_itens) <> 'array' or jsonb_array_length(p_itens) = 0 then
    raise exception 'Desconto sem item da vistoria de saída.' using errcode = '23514';
  end if;
  if round(p_caucao * 100) - round(p_valor * 100) <= 0 then
    raise exception 'Sem desconto, a devolução não leva itens.' using errcode = '23514';
  end if;
  select f.id into v_conf from public.conferencias f where f.contrato_id = p_contrato and f.tipo = 'saida';
  if v_conf is null then
    raise exception 'O contrato não tem vistoria de saída.' using errcode = '23514';
  end if;
  select count(*), count(distinct x.item_id), coalesce(sum(round(x.valor * 100)), 0), min(x.valor)
    into v_n, v_distintos, v_soma, v_minimo
    from jsonb_to_recordset(p_itens) as x(item_id uuid, valor numeric);
  if v_n <> v_distintos then
    raise exception 'Um item da vistoria entra uma vez só.' using errcode = '23514';
  end if;
  if v_minimo is null or v_minimo <= 0 then
    raise exception 'O valor de cada item tem de ser maior que zero.' using errcode = '23514';
  end if;
  select count(*) into v_validos
    from jsonb_to_recordset(p_itens) as x(item_id uuid, valor numeric)
    join public.conferencia_itens i on i.id = x.item_id and i.conferencia_id = v_conf and i.foto_path is not null;
  if v_validos <> v_n then
    raise exception 'Item fora da vistoria de saída deste contrato, ou sem foto.' using errcode = '23514';
  end if;
  if v_soma <> round(p_caucao * 100) - round(p_valor * 100) then
    raise exception 'A soma dos itens não é a caução menos o devolvido.' using errcode = '23514';
  end if;
  insert into public.caucao_acertos (contrato_id, tipo, caucao_total, valor_devolvido, data_devolucao, meio, status, registrado_por)
    values (p_contrato, 'desconto', p_caucao, p_valor, p_data, p_meio, 'aguardando_confirmacao', p_registrado_por)
    returning id into v_id;
  insert into public.caucao_acerto_itens (acerto_id, contrato_id, item_id, valor)
    select v_id, p_contrato, x.item_id, round(x.valor, 2) from jsonb_to_recordset(p_itens) as x(item_id uuid, valor numeric);
  return v_id;
end;
$$;
revoke all on function public.registrar_devolucao_com_itens_e1248(uuid, numeric, numeric, date, text, uuid, jsonb) from public, anon, authenticated;
grant execute on function public.registrar_devolucao_com_itens_e1248(uuid, numeric, numeric, date, text, uuid, jsonb) to service_role;
