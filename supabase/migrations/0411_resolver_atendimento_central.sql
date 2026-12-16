-- 0411 (Central da equipe, fatia 2a — mockup central-equipe-sequencia-completa, tela 4 "Fale com a Viva", aprovado pelo
-- Daniel em 12/12/2026): marcar a conversa de atendimento como resolvida passa pelo registo de acções (0396), na mesma
-- transação.
--   • resolver_atendimento(autor, chamado, detalhe): só o servidor executa. Trava o chamado; um chamado já resolvido ou
--     encerrado fica como está (nada no registo, nenhum evento) e a função devolve null.
--   • Escreve "atendimento_resolvido" no registo ANTES de mudar o chamado, com o rótulo "Chamado VN-… · assunto"; o
--     registo só aceita autor da equipe (profiles.role = 'admin').
--   • Grava o mesmo que o código gravava: estado resolvido, resolvido_em, atualizado_em e o evento de estado.
--   • Só lê a tabela dos chamados: as conversas entre moradores e proprietários nunca entram.
-- Quem chama: o botão "Marcar como resolvida" do chamado e as decisões da Central (anulação, devolução, denúncia de nota).
-- Só cria uma função; não mexe em dados. Idempotente.
create or replace function public.resolver_atendimento(p_autor uuid, p_chamado uuid, p_detalhe text) returns bigint
language plpgsql security definer set search_path = public
as $f$
declare
  r record;
  v_registo bigint;
begin
  select c.id, c.status, c.numero_publico, c.assunto
    into r
    from public.chamados c
   where c.id = p_chamado
   for update;
  if not found then
    raise exception 'chamado não encontrado' using errcode = 'P0002';
  end if;
  if r.status in ('resolvido', 'encerrado') then
    return null;
  end if;
  v_registo := public.registar_acao_equipe(
    p_autor,
    'atendimento_resolvido',
    'atendimento',
    p_chamado::text,
    left('Chamado ' || r.numero_publico || ' · ' || coalesce(nullif(btrim(r.assunto), ''), 'sem assunto'), 160),
    null);
  update public.chamados
     set status = 'resolvido',
         resolvido_em = now(),
         atualizado_em = now()
   where id = p_chamado;
  insert into public.chamado_eventos (chamado_id, ator_tipo, ator_id, acao, de, para, detalhe)
  values (p_chamado, 'admin', p_autor, 'status', r.status, 'resolvido', p_detalhe);
  return v_registo;
end;
$f$;
revoke all on function public.resolver_atendimento(uuid, uuid, text) from public, anon, authenticated;
grant execute on function public.resolver_atendimento(uuid, uuid, text) to service_role;
