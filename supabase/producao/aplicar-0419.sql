-- Viva Nomads — aplicar 0419 (Segurança F2c: aparelhos conhecidos, alertas de aparelho novo e trava do dinheiro).
-- Idempotente. Aplicada pela Action quando o PR é mesclado. Rollback: supabase/producao/rollback/0419_rollback.sql.
begin;
set local lock_timeout = '5s';

-- Os aparelhos que a conta já usou (o rótulo da lista de sessões, ex.: "Chrome no Windows").
create table if not exists public.aparelhos_conhecidos (
  user_id uuid not null references auth.users (id) on delete cascade,
  aparelho text not null check (char_length(aparelho) between 1 and 80),
  primeiro_em timestamptz not null default now(),
  ultimo_em timestamptz not null default now(),
  primary key (user_id, aparelho)
);

-- O alerta de cada entrada num aparelho novo, com a resposta da pessoa (Fui eu / Não fui eu).
create table if not exists public.alertas_aparelho (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  sessao_id uuid not null,
  aparelho text not null check (char_length(aparelho) between 1 and 80),
  criado_em timestamptz not null default now(),
  resposta text check (resposta in ('fui_eu', 'nao_fui_eu')),
  respondido_em timestamptz,
  unique (user_id, sessao_id)
);
create index if not exists alertas_aparelho_pendentes on public.alertas_aparelho (user_id) where resposta is null;

-- A trava do dinheiro depois de um "Não fui eu": as mudanças de dinheiro param até um laudo de identidade confirmado
-- feito depois de `desde` (regra em src/lib/seguranca/aparelho-novo.ts#travaAtiva).
create table if not exists public.travas_dinheiro (
  user_id uuid primary key references auth.users (id) on delete cascade,
  desde timestamptz not null default now(),
  alerta_id uuid references public.alertas_aparelho (id) on delete set null
);

alter table public.aparelhos_conhecidos enable row level security;
alter table public.alertas_aparelho enable row level security;
alter table public.travas_dinheiro enable row level security;

revoke all on public.aparelhos_conhecidos from anon, authenticated;
revoke all on public.alertas_aparelho from anon, authenticated;
revoke all on public.travas_dinheiro from anon, authenticated;
grant select on public.aparelhos_conhecidos to authenticated;
grant select on public.alertas_aparelho to authenticated;
grant select on public.travas_dinheiro to authenticated;

drop policy if exists aparelhos_conhecidos_dono_le on public.aparelhos_conhecidos;
create policy aparelhos_conhecidos_dono_le on public.aparelhos_conhecidos for select to authenticated using (user_id = auth.uid());
drop policy if exists alertas_aparelho_dono_le on public.alertas_aparelho;
create policy alertas_aparelho_dono_le on public.alertas_aparelho for select to authenticated using (user_id = auth.uid());
drop policy if exists travas_dinheiro_dono_le on public.travas_dinheiro;
create policy travas_dinheiro_dono_le on public.travas_dinheiro for select to authenticated using (user_id = auth.uid());

insert into supabase_migrations.schema_migrations (version, name)
select '20261212000419', '0419_aparelho_novo_e_trava_dinheiro'
where not exists (select 1 from supabase_migrations.schema_migrations where version = '20261212000419');
commit;
