-- Viva Nomads — aplicar 0402 (Central, fatia 3a: marcar a conta de teste passa pelo registo de acções).
-- Idempotente. Aplicada pela Action quando o PR é mesclado. Cria a função marcar_conta_teste; não mexe em dados.
-- Depende da 0396 (registar_acao_equipe). Rollback: supabase/producao/rollback/0402_rollback.sql.
begin;
set local lock_timeout = '5s';

create or replace function public.marcar_conta_teste(p_autor uuid, p_perfil uuid, p_marcar boolean) returns bigint
language plpgsql security definer set search_path = public
as $f$
declare
  r record;
  v_registo bigint;
begin
  if p_marcar is null then
    raise exception 'marcar ou desmarcar: o pedido não diz' using errcode = '22023';
  end if;
  select pr.id, pr.full_name, pr.is_teste
    into r
    from public.profiles pr
   where pr.id = p_perfil
   for update;
  if not found then
    raise exception 'conta não encontrada' using errcode = 'P0002';
  end if;
  if coalesce(r.is_teste, false) = p_marcar then
    return null;
  end if;
  v_registo := public.registar_acao_equipe(
    p_autor,
    case when p_marcar then 'conta_marcada_teste' else 'conta_desmarcada_teste' end,
    'conta',
    p_perfil::text,
    left(coalesce(nullif(btrim(r.full_name), ''), 'Conta sem nome'), 160),
    null);
  update public.profiles
     set is_teste = p_marcar
   where id = p_perfil;
  return v_registo;
end;
$f$;
revoke all on function public.marcar_conta_teste(uuid, uuid, boolean) from public, anon, authenticated;
grant execute on function public.marcar_conta_teste(uuid, uuid, boolean) to service_role;

insert into supabase_migrations.schema_migrations (version, name)
select '20261212000402', '0402_conta_teste_central'
where not exists (select 1 from supabase_migrations.schema_migrations where version = '20261212000402');
commit;
