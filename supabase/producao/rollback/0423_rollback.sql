-- Viva Nomads — rollback da 0423 (§39(3)). Tira a função do registo com itens, a trava e a tabela dos itens do desconto.
-- ATENÇÃO: os itens gravados perdem-se (os acertos ficam, com o valor). Nunca roda sozinho: o rollback do código vem
-- junto (o registo com desconto deixa de ter os itens, o termo e a tela 6 deixam de os listar).
begin;
set local lock_timeout = '5s';
drop function if exists public.registrar_devolucao_com_itens_e1248(uuid, numeric, numeric, date, text, uuid, jsonb);
drop table if exists public.caucao_acerto_itens;
drop function if exists public.caucao_acerto_itens_imutavel();
delete from supabase_migrations.schema_migrations where version = '20261219000423';
commit;
