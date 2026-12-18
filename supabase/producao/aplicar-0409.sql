-- Viva Nomads — aplicar 0409 (E1418 F3: a lista de interessados da cidade sem anúncios).
-- Idempotente. Aplicada pela Action quando o PR é mesclado. Rollback: supabase/producao/rollback/0409_rollback.sql.
begin;
set local lock_timeout = '5s';

create table if not exists public.interessados_cidade (
  id uuid primary key default gen_random_uuid(),
  email text not null check (char_length(email) between 6 and 254 and email = lower(btrim(email))),
  cidade text not null check (char_length(btrim(cidade)) between 2 and 80),
  uf text not null check (uf ~ '^[A-Z]{2}$'),
  criado_em timestamptz not null default now(),
  unique (email, uf, cidade)
);
create index if not exists interessados_cidade_uf_cidade on public.interessados_cidade (uf, cidade);
-- Retenção (coordenador, §38, 18/12): no máximo 12 meses à espera; a rotina diária apaga pela data da inscrição.
create index if not exists interessados_cidade_criado_em on public.interessados_cidade (criado_em);

-- Fechada: só o servidor (service role) lê e escreve. Ninguém de fora vê e-mails.
alter table public.interessados_cidade enable row level security;
revoke all on public.interessados_cidade from public, anon, authenticated;
grant all on public.interessados_cidade to service_role;

comment on table public.interessados_cidade is 'E1418 F3 (0409): a lista de interessados da cidade sem anúncios. O e-mail serve só para o aviso da primeira casa: sai o aviso, sai a linha. Sair antes: link assinado do próprio e-mail. Fica no máximo 12 meses: sem aviso nesse prazo, a rotina diária apaga a linha.';

insert into supabase_migrations.schema_migrations (version, name)
select '20261212000409', '0409_interessados_cidade_e1418'
where not exists (select 1 from supabase_migrations.schema_migrations where version = '20261212000409');
commit;
