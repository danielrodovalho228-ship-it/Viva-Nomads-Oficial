-- Viva Nomads — aplicar 0421 (check-in, tela 5: conferencias.regime e as respostas por item da vistoria).
-- O mesmo corpo da migração. Idempotente. Aplicada pela Action quando o PR é mesclado.
-- Rollback: supabase/producao/rollback/0421_rollback.sql.
begin;
set local lock_timeout = '5s';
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

insert into supabase_migrations.schema_migrations (version, name)
select '20261215000421', '0421_conferencia_respostas_por_item'
where not exists (select 1 from supabase_migrations.schema_migrations where version = '20261215000421');
commit;
