-- Viva Nomads — aplicar 0415 (E1464, Minha conta F4: o peso do pet e a validade da carteira de vacinação).
-- Só colunas novas, anuláveis, com checagem de faixa. Idempotente. Aplicada pela Action quando o PR é mesclado.
-- Rollback: supabase/producao/rollback/0415_rollback.sql.
begin;
set local lock_timeout = '5s';
alter table public.pets_inquilino add column if not exists peso_kg numeric(4,1);
alter table public.pets_inquilino add column if not exists carteira_valida_ate date;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'pets_inquilino_peso_faixa') then
    alter table public.pets_inquilino add constraint pets_inquilino_peso_faixa check (peso_kg is null or (peso_kg >= 0.1 and peso_kg <= 150));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'pets_inquilino_validade_faixa') then
    alter table public.pets_inquilino add constraint pets_inquilino_validade_faixa
      check (carteira_valida_ate is null or carteira_valida_ate between date '2000-01-01' and date '2100-12-31');
  end if;
end;
$$;

insert into supabase_migrations.schema_migrations (version, name)
select '20261212000415', '0415_pets_peso_e_validade_e1464'
where not exists (select 1 from supabase_migrations.schema_migrations where version = '20261212000415');
commit;
