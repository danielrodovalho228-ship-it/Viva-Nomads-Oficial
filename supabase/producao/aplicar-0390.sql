-- Viva Nomads — aplicar 0390 (ORDEM-2403, adendo: os valores fixam-se na aceitação).
-- Idempotente. Aplicada pela Action quando o PR é mesclado. Cria a tabela valores_do_aceite (fechada: o service_role
-- só lê e insere). Nada se apaga nem muda nas tabelas que já existem. Rollback: supabase/producao/rollback/0390_rollback.sql.
begin;
set local lock_timeout = '5s';

create table if not exists public.valores_do_aceite (
  lead_id uuid primary key references public.leads (id) on delete cascade,
  aluguel_mensal numeric(12, 2) not null check (aluguel_mensal > 0),
  condominio numeric(12, 2) not null default 0 check (condominio >= 0),
  contas_fixas numeric(12, 2) not null default 0 check (contas_fixas >= 0),
  limpeza_estadia jsonb check (limpeza_estadia is null or jsonb_typeof(limpeza_estadia) = 'object'),
  aceito_em timestamptz not null default now()
);
alter table public.valores_do_aceite enable row level security;
revoke all on table public.valores_do_aceite from public, anon, authenticated, service_role;
grant select, insert on table public.valores_do_aceite to service_role;
comment on table public.valores_do_aceite is 'ORDEM-2403 adendo (0390): os valores do anúncio no aceite da candidatura sem proposta (aluguel, condomínio, contas fixas, limpeza). O contrato e a 1.ª assinatura usam estes, não os do anúncio do dia. Só o servidor lê e insere; ninguém altera.';

insert into supabase_migrations.schema_migrations (version, name)
select '20261211000390', '0390_valores_do_aceite'
where not exists (select 1 from supabase_migrations.schema_migrations where version = '20261211000390');
commit;
