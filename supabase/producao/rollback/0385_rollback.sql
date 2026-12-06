-- Viva Nomads — rollback da 0385 (E1349): tira as três funções do servidor e devolve ao authenticated a porta antiga
-- delete_user_account (como estava na 0050). Nunca roda sozinho.
-- A coluna profiles.apagada_em e a tabela contas_apagadas só saem se nenhuma conta foi apagada: com contas apagadas, a
-- marca e a auditoria ficam (apagá-las perderia o registo do que já aconteceu).
begin;
set local lock_timeout = '5s';
drop function if exists public.gravar_arquivos_pendentes(uuid, jsonb);
drop function if exists public.apagar_conta(uuid);
drop function if exists public.pendencias_para_apagar_conta(uuid);
grant execute on function public.delete_user_account() to authenticated;
do $rb$
begin
  if not exists (select 1 from public.contas_apagadas) and not exists (select 1 from public.profiles where apagada_em is not null) then
    drop table public.contas_apagadas;
    alter table public.profiles drop column apagada_em;
  end if;
end
$rb$;
delete from supabase_migrations.schema_migrations where version = '20261205000385';
commit;
