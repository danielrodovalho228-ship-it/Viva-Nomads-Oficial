-- Viva Nomads — rollback da 0393 (ponto 7a). ATENÇÃO: apaga os valores registados das cobranças (os recuperados do
-- Asaas podem ler-se de novo; os da criação só voltam pela recuperação). Nunca roda sozinho: o rollback do código vem
-- junto.
begin;
set local lock_timeout = '5s';
drop trigger if exists cobranca_valor_imutavel on public.cobrancas_fechamento;
drop function if exists public.cobranca_valor_imutavel();
alter table public.cobrancas_fechamento drop constraint if exists cobrancas_fechamento_valor_com_origem_check;
alter table public.cobrancas_fechamento drop constraint if exists cobrancas_fechamento_valor_origem_check;
alter table public.cobrancas_fechamento drop constraint if exists cobrancas_fechamento_valor_check;
alter table public.cobrancas_fechamento drop column if exists valor_origem;
alter table public.cobrancas_fechamento drop column if exists valor;
delete from supabase_migrations.schema_migrations where version = '20261212000393';
commit;
