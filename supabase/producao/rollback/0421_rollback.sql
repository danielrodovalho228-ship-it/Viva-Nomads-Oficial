-- Viva Nomads — rollback da 0421 (check-in, tela 5). Tira as respostas por item, os gatilhos e as funções novas e a
-- coluna conferencias.regime. ATENÇÃO: as respostas por item gravadas perdem-se e as conferências item a item deixam de
-- se distinguir das da Opção B. Nunca roda sozinho: o rollback do código vem junto (a tela 5 deixa de gravar e de ler).
-- As travas de antes (0110, 0168, 0201) não são tocadas: a 0421 não as refez.
begin;
set local lock_timeout = '5s';
drop trigger if exists conferencia_itens_respondido on public.conferencia_itens;
drop table if exists public.conferencia_item_respostas;
drop trigger if exists conferencias_regime_imutavel on public.conferencias;
drop function if exists public.conferencia_item_respostas_regra();
drop function if exists public.conferencia_itens_respondido_trava();
drop function if exists public.conferencias_regime_imutavel();
alter table public.conferencias drop constraint if exists conferencias_regime_check;
alter table public.conferencias drop column if exists regime;
delete from supabase_migrations.schema_migrations where version = '20261215000421';
commit;
