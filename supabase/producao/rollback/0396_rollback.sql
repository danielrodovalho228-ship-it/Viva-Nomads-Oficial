-- Viva Nomads — rollback da 0396 (Central, fatia 0). Nunca roda sozinho: o rollback do código vem junto.
-- O registo de acções é a prova de quem mexeu no quê e não se apaga: com uma linha que seja, este rollback para sem
-- mexer em nada. Só desfaz a 0396 enquanto o registo estiver vazio.
begin;
set local lock_timeout = '5s';
do $$
begin
  if exists (select 1 from public.registo_acoes_equipe) then
    raise exception 'o registo de acções tem linhas: não se apaga (rollback da 0396 parado)';
  end if;
end;
$$;
drop function if exists public.registar_acao_equipe(uuid, text, text, text, text, text);
drop table if exists public.registo_acoes_equipe;
drop function if exists public.registo_acoes_equipe_imutavel();
delete from supabase_migrations.schema_migrations where version = '20261212000396';
commit;
