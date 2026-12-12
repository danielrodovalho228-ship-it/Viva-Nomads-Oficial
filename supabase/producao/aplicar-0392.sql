-- Viva Nomads — aplicar 0392 (E2411: gerar outro link de exportação do calendário — a versão do link por imóvel).
-- Idempotente. Aplicada pela Action quando o PR é mesclado. Só cria a tabela e a função novas; não mexe em dados.
-- Rollback: supabase/producao/rollback/0392_rollback.sql.
begin;
set local lock_timeout = '5s';

create table if not exists public.calendario_exportacao (
  property_id uuid primary key references public.properties(id) on delete cascade,
  versao integer not null check (versao >= 1),
  gerado_em timestamptz not null default now()
);

alter table public.calendario_exportacao enable row level security;
revoke all on public.calendario_exportacao from public, anon, authenticated;
grant all on public.calendario_exportacao to service_role;

-- Sobe a versão de uma vez (sem corrida entre dois cliques): a primeira vez fica 1; depois +1. Só o serviço chama, depois
-- de a ação conferir o dono pela sessão.
create or replace function public.calendario_novo_link(p_property_id uuid)
returns integer
language sql
security definer
set search_path = ''
as $$
  insert into public.calendario_exportacao as c (property_id, versao, gerado_em)
  values (p_property_id, 1, now())
  on conflict (property_id) do update set versao = c.versao + 1, gerado_em = now()
  returning c.versao;
$$;

revoke all on function public.calendario_novo_link(uuid) from public, anon, authenticated;
grant execute on function public.calendario_novo_link(uuid) to service_role;

insert into supabase_migrations.schema_migrations (version, name)
select '20261211000392', '0392_calendario_outro_link'
where not exists (select 1 from supabase_migrations.schema_migrations where version = '20261211000392');
commit;
