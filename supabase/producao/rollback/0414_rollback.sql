-- Viva Nomads — rollback da 0414 (check-in, tela 3). Tira a coluna conferencia_itens.estado e a trava dela. ATENÇÃO: o
-- estado registrado nos itens perde-se. Nunca roda sozinho: o rollback do código vem junto (registrarItemConferencia e
-- conferenciasDoContrato deixam de gravar e de ler a coluna).
begin;
set local lock_timeout = '5s';
alter table public.conferencia_itens drop constraint if exists conferencia_itens_estado_check;
alter table public.conferencia_itens drop column if exists estado;
delete from supabase_migrations.schema_migrations where version = '20261213000414';
commit;
