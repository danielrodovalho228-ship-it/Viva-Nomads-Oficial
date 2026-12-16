-- 0399 (Central da equipe, fatia 2c — mockup central-equipe-sequencia-completa, tela 10 "Credenciamento", aprovado pelo
-- Daniel em 12/12/2026): a decisão do credenciamento passa pelo registo de acções (0396), na mesma transação.
--   • decidir_credenciamento(autor, credenciamento, de, para, motivo, parceiro, critério): só o servidor executa. Trava a
--     linha no estado de onde se decide: se outra decisão mudou o estado no meio, dá erro e nada muda.
--   • Aprovar para teste e ativar escrevem "credenciamento_aprovado"; descredenciar (inclui recusar o pedido) escreve
--     "credenciamento_recusado", que o registo só aceita com o motivo.
--   • Escreve no registo ANTES de mudar o credenciamento; grava o mesmo que o código gravava (estado, motivo, quem,
--     quando, o parceiro e o critério) e marca ativado_em na ativação depois do teste.
-- As regras da decisão (transição, critério público, direito de resposta, teste e identidade) continuam no servidor.
-- Só cria uma função; não mexe em dados. Idempotente.
create or replace function public.decidir_credenciamento(p_autor uuid, p_id uuid, p_de text, p_para text, p_motivo text, p_parceiro uuid, p_criterio text) returns bigint
language plpgsql security definer set search_path = public
as $f$
declare
  r record;
  v_registo bigint;
begin
  if p_para is null or p_para not in ('em_teste', 'ativo', 'descredenciado') then
    raise exception 'decisão de credenciamento desconhecida' using errcode = '22023';
  end if;
  select c.id, c.cidade, c.numero_credenciado, left(coalesce(nullif(btrim(pr.full_name), ''), c.numero_credenciado) || ', ' || c.cidade, 160) as rotulo
    into r
    from public.avaliadores_credenciamento c
    left join public.profiles pr on pr.id = c.user_id
   where c.id = p_id and c.status = p_de
   for update of c;
  if not found then
    raise exception 'o credenciamento já mudou de situação' using errcode = 'P0002';
  end if;
  v_registo := public.registar_acao_equipe(
    p_autor,
    case when p_para = 'descredenciado' then 'credenciamento_recusado' else 'credenciamento_aprovado' end,
    'credenciamento',
    p_id::text,
    r.rotulo,
    case when p_para = 'descredenciado' then p_motivo else null end);
  update public.avaliadores_credenciamento
     set status = p_para,
         motivo = nullif(btrim(p_motivo), ''),
         decidido_por = p_autor,
         decidido_em = now(),
         parceiro_id = coalesce(p_parceiro, parceiro_id),
         criterio_descredenciamento = coalesce(p_criterio, criterio_descredenciamento),
         ativado_em = case when p_de = 'em_teste' and p_para = 'ativo' then now() else ativado_em end
   where id = p_id;
  return v_registo;
end;
$f$;
revoke all on function public.decidir_credenciamento(uuid, uuid, text, text, text, uuid, text) from public, anon, authenticated;
grant execute on function public.decidir_credenciamento(uuid, uuid, text, text, text, uuid, text) to service_role;
