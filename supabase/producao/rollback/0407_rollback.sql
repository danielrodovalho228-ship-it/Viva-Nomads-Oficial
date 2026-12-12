-- Viva Nomads — rollback da 0407: tira os motivos da estadia (lista) e o consentimento de saúde do perfil.
-- Só use se o Daniel mandar. O motivo antigo (0141, motivo_estadia) fica como está.
begin;
set local lock_timeout = '5s';
alter table public.profiles drop constraint if exists profiles_motivo_saude_consentido_chk;
alter table public.profiles drop constraint if exists profiles_motivos_estadia_chk;
alter table public.profiles drop column if exists motivo_saude_consentido_em;
alter table public.profiles drop column if exists motivos_estadia;
delete from supabase_migrations.schema_migrations where version = '20261212000407';
commit;
