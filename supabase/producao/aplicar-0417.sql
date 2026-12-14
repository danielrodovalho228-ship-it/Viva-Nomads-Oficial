-- Viva Nomads — aplicar 0417 (Segurança F1b: Sessões e aparelhos — minhas_sessoes() e fechar_minha_sessao(uuid) sobre
-- auth.sessions, só da própria pessoa). Idempotente. Aplicada pela Action quando o PR é mesclado.
-- Rollback: supabase/producao/rollback/0417_rollback.sql.
begin;
set local lock_timeout = '5s';

-- Guarda: as funções correm com os direitos de quem as cria. Sem select e delete em auth.sessions, para tudo aqui (a
-- transação volta) em vez de criar funções que falham na tela.
do $$
begin
  if not has_table_privilege(current_user, 'auth.sessions', 'select')
     or not has_table_privilege(current_user, 'auth.sessions', 'delete') then
    raise exception '0417: o papel % não tem select e delete em auth.sessions', current_user;
  end if;
end;
$$;

-- A lista: as sessões abertas da PRÓPRIA pessoa (auth.uid()), com o aparelho e as datas. Nunca o IP.
-- refreshed_at é timestamp sem fuso, gravado em UTC pelo Auth.
create or replace function public.minhas_sessoes()
returns table (id uuid, criada_em timestamptz, ultima_atividade timestamptz, user_agent text, atual boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select s.id,
         s.created_at,
         coalesce(s.refreshed_at at time zone 'UTC', s.updated_at),
         s.user_agent,
         s.id is not distinct from (auth.jwt() ->> 'session_id')::uuid
    from auth.sessions s
   where s.user_id = auth.uid()
     and (s.not_after is null or s.not_after > now())
   order by s.created_at desc
   limit 50;
$$;

-- Fechar uma sessão: só da própria pessoa e nunca a deste aparelho (para isso há o Sair). Apagar a linha revoga os
-- refresh tokens dela (on delete cascade no Auth): o aparelho sai quando o acesso atual vence.
create or replace function public.fechar_minha_sessao(p_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  n integer;
begin
  if auth.uid() is null then
    return false;
  end if;
  delete from auth.sessions s
   where s.id = p_id
     and s.user_id = auth.uid()
     and s.id is distinct from (auth.jwt() ->> 'session_id')::uuid;
  get diagnostics n = row_count;
  return n = 1;
end;
$$;

revoke all on function public.minhas_sessoes() from public, anon;
revoke all on function public.fechar_minha_sessao(uuid) from public, anon;
grant execute on function public.minhas_sessoes() to authenticated;
grant execute on function public.fechar_minha_sessao(uuid) to authenticated;

insert into supabase_migrations.schema_migrations (version, name)
select '20261212000417', '0417_sessoes_da_conta_seguranca'
where not exists (select 1 from supabase_migrations.schema_migrations where version = '20261212000417');
commit;
