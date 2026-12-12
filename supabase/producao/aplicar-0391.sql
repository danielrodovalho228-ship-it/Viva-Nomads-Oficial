-- Viva Nomads — aplicar 0391 (E1436: a coerência do conjunto de fotos — o veredito por conjunto e a confirmação do
-- dono). Idempotente. Aplicada pela Action quando o PR é mesclado. Só cria a tabela nova; não mexe em dados.
-- Rollback: supabase/producao/rollback/0391_rollback.sql.
begin;
set local lock_timeout = '5s';

create table if not exists public.fotos_coerencia (
  property_id uuid not null references public.properties(id) on delete cascade,
  impressao text not null check (impressao ~ '^[0-9a-f]{64}$'),
  misturado boolean not null,
  suspeitas smallint[] not null default '{}' check (cardinality(suspeitas) <= 40),
  modelo text not null check (char_length(modelo) between 1 and 60),
  conferido_em timestamptz not null default now(),
  confirmado_em timestamptz,
  confirmado_por uuid references auth.users(id) on delete set null,
  primary key (property_id, impressao),
  check ((confirmado_em is null) = (confirmado_por is null))
);

alter table public.fotos_coerencia enable row level security;
revoke all on public.fotos_coerencia from public, anon, authenticated;
grant select on public.fotos_coerencia to authenticated;
grant all on public.fotos_coerencia to service_role;

do $$
begin
  if not exists (select 1 from pg_policies where schemaname='public' and tablename='fotos_coerencia' and policyname='fotos_coerencia: dono le') then
    create policy "fotos_coerencia: dono le" on public.fotos_coerencia for select to authenticated
      using (exists (select 1 from public.properties p where p.id = property_id and p.owner_id = auth.uid()) or public.is_admin());
  end if;
end;
$$;

insert into supabase_migrations.schema_migrations (version, name)
select '20261211000391', '0391_coerencia_das_fotos_e1436'
where not exists (select 1 from supabase_migrations.schema_migrations where version = '20261211000391');
commit;
