-- Viva Nomads — rollback da 0415 (E1464). Tira o peso e a validade da carteira da ficha do pet.
-- ATENÇÃO: apaga os pesos e as validades já informados. Nunca roda sozinho: o rollback do código vem junto
-- (as actions dos pets deixam de ler e gravar peso_kg e carteira_valida_ate).
begin;
set local lock_timeout = '5s';
alter table public.pets_inquilino drop constraint if exists pets_inquilino_validade_faixa;
alter table public.pets_inquilino drop constraint if exists pets_inquilino_peso_faixa;
alter table public.pets_inquilino drop column if exists carteira_valida_ate;
alter table public.pets_inquilino drop column if exists peso_kg;
delete from supabase_migrations.schema_migrations where version = '20261212000415';
commit;
