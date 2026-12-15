-- 0421 — Check-in, tela 5 (decisão do coordenador de 15/12/2026, (A): o mockup aprovado substitui a Opção B do Prompt 35B).
-- A vistoria nova é respondida ITEM A ITEM: na entrada o morador captura e o proprietário confere cada item; na saída, o
-- inverso. A resposta é "confere" ou "contesta" (com motivo e foto opcional), uma vez por item, dentro do prazo vigente.
--  1. conferencias.regime: 'opcao_b' (a de sempre) ou 'item_a_item'. As conferências que já existem ficam TODAS na
--     Opção B (o default da coluna, sem update) e o regime nunca muda depois de a linha nascer. O default continua
--     'opcao_b': só o caminho de abertura da tela 5 grava 'item_a_item', a partir do dia em que ela entrar.
--  2. conferencia_item_respostas: item, parte que responde, decisão, motivo, foto e hora. Uma por item (unique).
--  3. A regra do banco (vale também para o service_role, como as travas da 0110): só numa conferência item a item; só o
--     lado confirmador do tipo (entrada: proprietario; saída: inquilino); só a item do lado que captura e da mesma
--     conferência; não depois do prazo gravado (prazo_em, 0369); nunca muda nem some (só a cascata do contrato).
--     Sem prazo gravado, a conferência ainda está antes da âncora (E1238): o servidor confere o prazo vivo
--     (janelaEncerrada, src/lib/conferencia.ts), como hoje.
--  4. A conferência fechada não recebe resposta (a mesma conferencia_fechada_trava da 0201, num gatilho novo).
--  5. O item respondido não muda nem sai (gatilho novo em conferencia_itens; as travas de antes ficam como estão).
-- O que NÃO faz: não muda prazo, silêncio, fecho nem as conferências que existem; não refaz função nenhuma. Sem dado
-- pessoal. Rollback: supabase/producao/rollback/0421_rollback.sql.

-- 1. A marca de regime.
alter table public.conferencias add column if not exists regime text not null default 'opcao_b';
alter table public.conferencias drop constraint if exists conferencias_regime_check;
alter table public.conferencias add constraint conferencias_regime_check check (regime in ('opcao_b', 'item_a_item'));
comment on column public.conferencias.regime is 'Check-in, tela 5: opcao_b (Prompt 35B, as de antes) ou item_a_item (resposta por item). Não muda depois de a linha nascer.';

create or replace function public.conferencias_regime_imutavel() returns trigger
language plpgsql set search_path = public as $$
begin
  if new.regime is distinct from old.regime then
    raise exception 'O regime da conferência não muda depois de ela nascer.' using errcode = '42501';
  end if;
  return new;
end;
$$;
drop trigger if exists conferencias_regime_imutavel on public.conferencias;
create trigger conferencias_regime_imutavel before update of regime on public.conferencias
  for each row execute function public.conferencias_regime_imutavel();

-- 2. As respostas por item.
create table if not exists public.conferencia_item_respostas (
  id uuid primary key default gen_random_uuid(),
  conferencia_id uuid not null references public.conferencias (id) on delete cascade,
  item_id uuid not null references public.conferencia_itens (id) on delete cascade,
  parte text not null check (parte in ('proprietario', 'inquilino')),
  autor_id uuid references auth.users (id) on delete set null,
  decisao text not null check (decisao in ('confere', 'contesta')),
  motivo text check (motivo is null or length(motivo) <= 1000),
  foto_path text check (foto_path is null or foto_path ~ '^[0-9a-zA-Z-]+/[0-9a-zA-Z._-]+$'),
  decidido_em timestamptz not null default now(),
  unique (item_id),
  check (decisao <> 'contesta' or length(btrim(coalesce(motivo, ''))) > 0),
  check (decisao <> 'confere' or (motivo is null and foto_path is null))
);
create index if not exists conferencia_item_respostas_conf_idx on public.conferencia_item_respostas (conferencia_id, decidido_em);
create index if not exists conferencia_item_respostas_autor_idx on public.conferencia_item_respostas (autor_id);
comment on table public.conferencia_item_respostas is 'Check-in, tela 5: a resposta do lado confirmador a cada item (confere ou contesta). Só o servidor grava; as partes leem. Imutável.';

-- 3. A regra do banco.
create or replace function public.conferencia_item_respostas_regra() returns trigger
language plpgsql set search_path = public as $$
declare
  c record;
  i record;
begin
  if tg_op <> 'INSERT' then
    -- Só a cascata (contrato, conferência ou item apagados por cima) passa.
    if tg_op = 'DELETE' and pg_trigger_depth() > 1 then
      return old;
    end if;
    raise exception 'A resposta ao item não pode ser alterada.' using errcode = '42501';
  end if;
  select f.tipo, f.regime, f.prazo_em into c from public.conferencias f where f.id = new.conferencia_id;
  if not found then
    raise exception 'Conferência inexistente.' using errcode = '23503';
  end if;
  if c.regime <> 'item_a_item' then
    raise exception 'Esta vistoria não é respondida item a item.' using errcode = '42501';
  end if;
  if new.parte <> (case c.tipo when 'entrada' then 'proprietario' else 'inquilino' end) then
    raise exception 'Só o lado que confere esta vistoria responde aos itens.' using errcode = '42501';
  end if;
  select t.conferencia_id, t.parte into i from public.conferencia_itens t where t.id = new.item_id;
  if not found or i.conferencia_id <> new.conferencia_id then
    raise exception 'O item não é desta vistoria.' using errcode = '42501';
  end if;
  if i.parte = new.parte then
    raise exception 'Só se responde a item registrado pela outra parte.' using errcode = '42501';
  end if;
  if c.prazo_em is not null and now() > c.prazo_em then
    raise exception 'O prazo desta vistoria encerrou.' using errcode = '42501';
  end if;
  return new;
end;
$$;
drop trigger if exists conferencia_item_respostas_regra on public.conferencia_item_respostas;
create trigger conferencia_item_respostas_regra before insert or update or delete on public.conferencia_item_respostas
  for each row execute function public.conferencia_item_respostas_regra();

-- 4. A conferência fechada não recebe resposta.
drop trigger if exists conferencia_item_respostas_fechada on public.conferencia_item_respostas;
create trigger conferencia_item_respostas_fechada before insert or update or delete on public.conferencia_item_respostas
  for each row execute function public.conferencia_fechada_trava();

-- 5. O item respondido não muda nem sai.
create or replace function public.conferencia_itens_respondido_trava() returns trigger
language plpgsql set search_path = public as $$
begin
  if pg_trigger_depth() = 1 and exists (select 1 from public.conferencia_item_respostas r where r.item_id = old.id) then
    raise exception 'O item já foi respondido e não pode mais ser alterado.' using errcode = '42501';
  end if;
  return coalesce(new, old);
end;
$$;
drop trigger if exists conferencia_itens_respondido on public.conferencia_itens;
create trigger conferencia_itens_respondido before update or delete on public.conferencia_itens
  for each row execute function public.conferencia_itens_respondido_trava();

-- Acesso: as partes do contrato e a equipe leem (pela política da própria conferência, como na 0110); só o servidor grava.
alter table public.conferencia_item_respostas enable row level security;
revoke all on public.conferencia_item_respostas from anon, authenticated;
grant select on public.conferencia_item_respostas to authenticated;
grant all on public.conferencia_item_respostas to service_role;
drop policy if exists "conferencia item respostas: partes e equipe" on public.conferencia_item_respostas;
create policy "conferencia item respostas: partes e equipe" on public.conferencia_item_respostas for select to authenticated using (
  exists (select 1 from public.conferencias f where f.id = conferencia_item_respostas.conferencia_id)
);
