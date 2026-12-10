-- Viva Nomads — aplicar 0387 (E1362, perna do compartilhamento: o link só de leitura da simulação).
-- Idempotente. Aplicada pela Action quando o PR é mesclado. Cria a tabela simulacoes_compartilhadas (fechada: só o
-- service_role). Nada se apaga. Rollback: supabase/producao/rollback/0387_rollback.sql.
begin;
set local lock_timeout = '5s';

create table if not exists public.simulacoes_compartilhadas (
  id uuid primary key default gen_random_uuid(),
  token text not null unique check (token ~ '^[A-Za-z0-9_-]{22}$'),
  folha jsonb not null,
  autor_id uuid not null references public.profiles(id) on delete cascade,
  criado_em timestamptz not null default now()
);
create index if not exists simulacoes_compartilhadas_autor_idx on public.simulacoes_compartilhadas (autor_id);
alter table public.simulacoes_compartilhadas enable row level security;
revoke all on table public.simulacoes_compartilhadas from public, anon, authenticated;
grant select, insert, delete on table public.simulacoes_compartilhadas to service_role;

insert into supabase_migrations.schema_migrations (version, name)
select '20261210000387', '0387_simulacoes_compartilhadas_e1362'
where not exists (select 1 from supabase_migrations.schema_migrations where version = '20261210000387');
commit;
