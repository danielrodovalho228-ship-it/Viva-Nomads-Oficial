-- Viva Nomads — rollback da 0390 (ORDEM-2403, adendo): tira a tabela valores_do_aceite. Nunca roda sozinho.
-- Depois dele, o código volta ao caminho de antes nos contratos sem proposta (o aluguel e os extras do anúncio do dia):
-- o servidor trata a tabela ausente como "sem cópia". As cópias guardadas perdem-se; os contratos já assinados não mudam
-- (o congelado está em contratos.pets_regras_congeladas).
begin;
set local lock_timeout = '5s';
drop table if exists public.valores_do_aceite;
delete from supabase_migrations.schema_migrations where version = '20261211000390';
commit;
