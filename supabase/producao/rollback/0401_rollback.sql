-- Viva Nomads — rollback da 0401 (Central, fatia 2b). Nunca roda sozinho: o rollback do código vem junto (sem ele, a
-- decisão chamaria uma função que já não existe e a tela leria uma coluna que já não existe). Tira a função e a coluna
-- motivo_decisao (os motivos das decisões tomadas saem da pendência; ficam no registo de acções, que não se apaga).
begin;
set local lock_timeout = '5s';
drop function if exists public.decidir_contestacao(uuid, uuid, text, text);
alter table public.conforto_pendencias drop constraint if exists conforto_pendencias_motivo_decisao_chk;
alter table public.conforto_pendencias drop column if exists motivo_decisao;
delete from supabase_migrations.schema_migrations where version = '20261212000401';
commit;
