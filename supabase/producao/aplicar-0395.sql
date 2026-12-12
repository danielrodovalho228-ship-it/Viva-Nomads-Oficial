-- Viva Nomads — aplicar 0395 (ponto 7c: a limpeza de preparo fixa-se na aceitação).
-- Idempotente. Aplicada pela Action quando o PR é mesclado. Junta a coluna limpeza_preparo (anulável, não negativa) a
-- valores_do_aceite. Não toca na 0390 nem apaga nada. Rollback: supabase/producao/rollback/0395_rollback.sql.
begin;
set local lock_timeout = '5s';

alter table public.valores_do_aceite add column if not exists limpeza_preparo numeric(12, 2);
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'valores_do_aceite_limpeza_preparo_check') then
    alter table public.valores_do_aceite add constraint valores_do_aceite_limpeza_preparo_check check (limpeza_preparo is null or limpeza_preparo >= 0);
  end if;
end $$;
comment on column public.valores_do_aceite.limpeza_preparo is 'Ponto 7c (0395): a limpeza de preparo do anúncio no aceite. null = cópia anterior à 0395 (vale a do anúncio).';

insert into supabase_migrations.schema_migrations (version, name)
select '20261212000395', '0395_limpeza_preparo_no_aceite'
where not exists (select 1 from supabase_migrations.schema_migrations where version = '20261212000395');
commit;
