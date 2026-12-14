-- Viva Nomads — rollback da 0419 (Segurança F2c): tira a trava do dinheiro, os alertas e os aparelhos conhecidos.
begin;
drop table if exists public.travas_dinheiro;
drop table if exists public.alertas_aparelho;
drop table if exists public.aparelhos_conhecidos;
delete from supabase_migrations.schema_migrations where version = '20261212000419';
commit;
