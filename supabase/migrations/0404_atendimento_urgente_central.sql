-- 0404 (Central da equipe, fatia 4c — mockup central-equipe-sequencia-completa, tela 13 "Prazos e prioridades", aprovado
-- pelo Daniel em 12/12/2026): "Marcar um item urgente pede o motivo e fica no registo." (cerca 4)
--   • marcar_atendimento_urgente(autor, chamado, motivo, prazos novos): só o servidor executa. Trava o chamado; já
--     urgente (P1), nada muda (nem registo) e devolve null.
--   • Escreve "item_marcado_urgente" no registo de acções (0396: o motivo é obrigatório, de 3 a 500) ANTES de mudar o
--     chamado, com o rótulo "Chamado VN-… · assunto"; depois grava o que o código gravava: P1, os prazos (calculados
--     pelo servidor, como antes), atualizado_em e o evento de prioridade, agora com o motivo.
-- Só lê a tabela dos chamados. Só cria uma função; não mexe em dados. Idempotente.
create or replace function public.marcar_atendimento_urgente(p_autor uuid, p_chamado uuid, p_motivo text, p_prazo_primeira timestamptz, p_prazo_resolucao timestamptz) returns bigint
language plpgsql security definer set search_path = public
as $f$
declare
  r record;
  v_registo bigint;
begin
  select c.id, c.numero_publico, c.assunto, c.prioridade
    into r
    from public.chamados c
   where c.id = p_chamado
   for update;
  if not found then
    raise exception 'chamado não encontrado' using errcode = 'P0002';
  end if;
  if r.prioridade = 'p1' then
    return null;
  end if;
  v_registo := public.registar_acao_equipe(
    p_autor,
    'item_marcado_urgente',
    'atendimento',
    p_chamado::text,
    left('Chamado ' || r.numero_publico || ' · ' || coalesce(nullif(btrim(r.assunto), ''), 'sem assunto'), 160),
    p_motivo);
  update public.chamados
     set prioridade = 'p1',
         prazo_primeira_resposta = p_prazo_primeira,
         prazo_resolucao = p_prazo_resolucao,
         atualizado_em = now()
   where id = p_chamado;
  insert into public.chamado_eventos (chamado_id, ator_tipo, ator_id, acao, de, para, detalhe)
  values (p_chamado, 'admin', p_autor, 'prioridade', r.prioridade, 'p1', left(btrim(p_motivo), 500));
  return v_registo;
end;
$f$;
revoke all on function public.marcar_atendimento_urgente(uuid, uuid, text, timestamptz, timestamptz) from public, anon, authenticated;
grant execute on function public.marcar_atendimento_urgente(uuid, uuid, text, timestamptz, timestamptz) to service_role;
