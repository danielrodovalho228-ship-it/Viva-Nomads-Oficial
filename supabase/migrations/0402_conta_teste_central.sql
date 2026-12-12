-- 0402 (Central da equipe, fatia 3a — mockup central-equipe-sequencia-completa, tela 6 "Contas e pessoas" e tela 7
-- "Registo", aprovado pelo Daniel em 12/12/2026): marcar e desmarcar uma conta como de teste passa pelo registo de acções
-- (0396), na mesma transação.
--   • marcar_conta_teste(autor, perfil, marcar): só o servidor executa. Trava o perfil; se a conta já está como se pede,
--     nada muda (nem registo) e devolve null.
--   • Escreve "conta_marcada_teste" ou "conta_desmarcada_teste" (rótulo: o nome da conta) ANTES de mudar is_teste; o
--     registo só aceita autor da equipe.
-- O gatilho da 0135 continua a deixar só o servidor mudar is_teste (esta função corre pela chave de serviço).
-- Só cria uma função; não mexe em dados. Idempotente.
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
