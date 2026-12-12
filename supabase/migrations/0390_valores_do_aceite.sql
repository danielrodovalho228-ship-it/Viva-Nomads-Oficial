-- 0390 — ORDEM-2403, adendo (classe B: dinheiro, contrato, defesa do consumidor; decisão do coordenador de 11/12/2026):
-- os valores fixam-se na ACEITAÇÃO, não na primeira assinatura. Com proposta, a versão aceite (proposta_versoes) já
-- guarda o aluguel, o condomínio, as contas e as limpezas combinados — nada a criar. Sem proposta (a candidatura aceite
-- direto pelo dono), guarda-se aqui, no aceite, uma cópia dos valores do anúncio desse momento: é ela que o contrato leva
-- e que a 1.ª assinatura congela, mesmo que o dono edite o anúncio depois.
-- Uma linha por candidatura, gravada uma vez pelo servidor (aceitarCandidatura). Fechada a todos menos ao service_role,
-- que só lê e insere: ninguém a altera (sem UPDATE para nenhum papel); sai em cascata com a candidatura. Sem funções.
-- Idempotente. Rollback: supabase/producao/rollback/0390_rollback.sql.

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
