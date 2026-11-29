-- 0375 (E1261 PR 4; lote 36, ponto 3; lote 37; lote 38, pontos 1 e 5): três mudanças nas funções da disputa da 0374.
--   aceitar_acordo_caucao   : o aceite fora dos limites deixa a proposta sem efeito (a conta da caução mudou depois dela) e
--                             responde fora_dos_limites com o valor, o piso e a caução, para o aviso aos dois; a sem efeito
--                             responde sem_efeito, separado de ja_respondida (a aceita ou a recusada).
--   as três (propor, aceitar, registrar_resultado): recusam com 22023 o valor que não é em centavos
--                             (p_valor <> round(p_valor, 2)): a coluna numeric(12,2) arredondaria em silêncio.
-- O que NÃO faz: não cria tabela nem coluna; não grava nem regrava linha nenhuma; as assinaturas e as permissões ficam.
-- Rollback: supabase/producao/rollback/0375_rollback.sql (repõe as três funções da 0374).

create or replace function public.propor_acordo_caucao(p_contrato uuid, p_papel text, p_autor uuid, p_valor numeric, p_agora timestamptz, p_recusar uuid default null)
returns jsonb language plpgsql security definer set search_path = public as $f$
declare
  v_prazo record;
  v_aberta record;
  v_lim record;
  v_nova uuid;
  v_retomada boolean := false;
begin
  if p_contrato is null or p_agora is null or p_valor is null or p_valor < 0 or coalesce(p_papel, '') not in ('dono', 'morador') then
    raise exception 'propor_acordo_caucao: proposta incoerente' using errcode = '22023';
  end if;
  -- Lote 37: só valores em centavos (a coluna arredondaria em silêncio um valor como 500,005).
  if p_valor <> round(p_valor, 2) then
    raise exception 'propor_acordo_caucao: o valor tem de ser em centavos' using errcode = '22023';
  end if;
  select respostas_em, devolvida_em, disputa_fim_em into v_prazo from public.caucao_prazos where contrato_id = p_contrato for update;
  if not found or v_prazo.respostas_em is null then return jsonb_build_object('ok', false, 'motivo', 'sem_disputa'); end if;
  if v_prazo.disputa_fim_em is not null or v_prazo.devolvida_em is not null then return jsonb_build_object('ok', false, 'motivo', 'encerrada'); end if;
  if not exists (select 1 from public.caucao_desconto_itens where contrato_id = p_contrato and status = 'contestado') then
    -- Com um contestado retirado, a disputa acabou na retirada (I11); sem nenhum, nunca houve.
    if exists (select 1 from public.caucao_desconto_itens where contrato_id = p_contrato and status = 'retirado' and status_antes_retirada = 'contestado') then
      return jsonb_build_object('ok', false, 'motivo', 'encerrada');
    end if;
    return jsonb_build_object('ok', false, 'motivo', 'sem_disputa');
  end if;
  -- Lote 35, ponto B: o valor, de novo, debaixo da trava (a conferência do servidor é só para a mensagem).
  select caucao, piso into v_lim from public.limites_da_disputa_caucao(p_contrato);
  if p_valor < v_lim.piso or p_valor > v_lim.caucao then return jsonb_build_object('ok', false, 'motivo', 'fora_dos_limites'); end if;
  select id, papel into v_aberta from public.caucao_propostas_acordo where contrato_id = p_contrato and status = 'aberta' for update;
  if p_recusar is null then
    if v_aberta.id is not null then return jsonb_build_object('ok', false, 'motivo', 'ja_ha_proposta'); end if;
  else
    if v_aberta.id is null or v_aberta.id <> p_recusar then return jsonb_build_object('ok', false, 'motivo', 'ja_respondida'); end if;
    if v_aberta.papel = p_papel then return jsonb_build_object('ok', false, 'motivo', 'propria'); end if;
    update public.caucao_propostas_acordo set status = 'recusada', respondida_em = p_agora, respondida_por = p_autor where id = v_aberta.id;
  end if;
  insert into public.caucao_propostas_acordo (contrato_id, papel, autor_id, valor, criada_em) values (p_contrato, p_papel, p_autor, p_valor, p_agora) returning id into v_nova;
  update public.caucao_disputa_arquivamentos set retomada_em = p_agora, retomada_papel = p_papel where contrato_id = p_contrato and retomada_em is null;
  v_retomada := found;
  update public.caucao_prazos set disputa_movimento_em = p_agora, aviso_arquivamento_em = null, atualizado_em = p_agora where contrato_id = p_contrato;
  return jsonb_build_object('ok', true, 'proposta', v_nova, 'recusada', case when p_recusar is null then null else v_aberta.id end, 'retomada', v_retomada);
end;
$f$;
revoke all on function public.propor_acordo_caucao(uuid, text, uuid, numeric, timestamptz, uuid) from public, anon, authenticated;
grant execute on function public.propor_acordo_caucao(uuid, text, uuid, numeric, timestamptz, uuid) to service_role;

create or replace function public.aceitar_acordo_caucao(p_contrato uuid, p_proposta uuid, p_papel text, p_por uuid, p_agora timestamptz)
returns jsonb language plpgsql security definer set search_path = public as $f$
declare
  v_prazo record;
  v_proposta record;
  v_lim record;
  v_retomada boolean := false;
begin
  if p_contrato is null or p_proposta is null or p_agora is null or coalesce(p_papel, '') not in ('dono', 'morador') then
    raise exception 'aceitar_acordo_caucao: aceite incoerente' using errcode = '22023';
  end if;
  select respostas_em, devolvida_em, disputa_fim_em into v_prazo from public.caucao_prazos where contrato_id = p_contrato for update;
  if not found or v_prazo.respostas_em is null then return jsonb_build_object('ok', false, 'motivo', 'sem_disputa'); end if;
  if v_prazo.disputa_fim_em is not null or v_prazo.devolvida_em is not null then return jsonb_build_object('ok', false, 'motivo', 'encerrada'); end if;
  select id, papel, valor, status into v_proposta from public.caucao_propostas_acordo where id = p_proposta and contrato_id = p_contrato for update;
  if not found then return jsonb_build_object('ok', false, 'motivo', 'sem_proposta'); end if;
  -- Lote 38, 5: a sem efeito responde sem_efeito; a aceita ou a recusada, ja_respondida.
  if v_proposta.status = 'sem_efeito' then return jsonb_build_object('ok', false, 'motivo', 'sem_efeito'); end if;
  if v_proposta.status <> 'aberta' then return jsonb_build_object('ok', false, 'motivo', 'ja_respondida'); end if;
  -- Lote 37: o valor guardado é sempre em centavos (numeric(12,2)); a conferência fica, igual nas três funções.
  if v_proposta.valor <> round(v_proposta.valor, 2) then
    raise exception 'aceitar_acordo_caucao: o valor tem de ser em centavos' using errcode = '22023';
  end if;
  if v_proposta.papel = p_papel then return jsonb_build_object('ok', false, 'motivo', 'propria'); end if;
  -- Lote 35, ponto B: o valor da proposta conferido de novo, agora (o piso sobe quando um desconto sai).
  select caucao, piso into v_lim from public.limites_da_disputa_caucao(p_contrato);
  -- Lote 36, 3: fora dos limites, a proposta fica sem efeito (a conta da caução mudou depois dela); o servidor avisa os dois.
  if v_proposta.valor < v_lim.piso or v_proposta.valor > v_lim.caucao then
    update public.caucao_propostas_acordo set status = 'sem_efeito', respondida_em = p_agora where id = v_proposta.id;
    return jsonb_build_object('ok', false, 'motivo', 'fora_dos_limites', 'valor', v_proposta.valor, 'piso', v_lim.piso, 'caucao', v_lim.caucao);
  end if;
  update public.caucao_propostas_acordo set status = 'aceita', respondida_em = p_agora, respondida_por = p_por where id = v_proposta.id;
  update public.caucao_disputa_arquivamentos set retomada_em = p_agora, retomada_papel = p_papel where contrato_id = p_contrato and retomada_em is null;
  v_retomada := found;
  update public.caucao_prazos
     set disputa_fim_em = p_agora, disputa_saida = 'acordo', disputa_valor = v_proposta.valor, disputa_registrado_por = p_por,
         disputa_registrado_papel = p_papel, disputa_proposta_id = v_proposta.id, disputa_movimento_em = p_agora,
         aviso_arquivamento_em = null, atualizado_em = p_agora
   where contrato_id = p_contrato;
  return jsonb_build_object('ok', true, 'valor', v_proposta.valor, 'proposta', v_proposta.id, 'retomada', v_retomada);
end;
$f$;
revoke all on function public.aceitar_acordo_caucao(uuid, uuid, text, uuid, timestamptz) from public, anon, authenticated;
grant execute on function public.aceitar_acordo_caucao(uuid, uuid, text, uuid, timestamptz) to service_role, authenticated;

create or replace function public.registrar_resultado_caucao(p_contrato uuid, p_saida text, p_valor numeric, p_documento text, p_papel text, p_por uuid, p_agora timestamptz)
returns jsonb language plpgsql security definer set search_path = public as $f$
declare
  v_prazo record;
  v_sem_efeito uuid;
  v_lim record;
  v_retomada boolean := false;
begin
  if p_contrato is null or p_agora is null or p_valor is null or p_valor < 0 or coalesce(p_saida, '') not in ('vistoriador', 'juizado') or coalesce(p_papel, '') not in ('dono', 'morador') then
    raise exception 'registrar_resultado_caucao: resultado incoerente' using errcode = '22023';
  end if;
  -- Lote 37: só valores em centavos.
  if p_valor <> round(p_valor, 2) then
    raise exception 'registrar_resultado_caucao: o valor tem de ser em centavos' using errcode = '22023';
  end if;
  if char_length(btrim(coalesce(p_documento, ''))) = 0 then return jsonb_build_object('ok', false, 'motivo', 'sem_documento'); end if;
  select respostas_em, devolvida_em, disputa_fim_em into v_prazo from public.caucao_prazos where contrato_id = p_contrato for update;
  if not found or v_prazo.respostas_em is null then return jsonb_build_object('ok', false, 'motivo', 'sem_disputa'); end if;
  if v_prazo.disputa_fim_em is not null or v_prazo.devolvida_em is not null then return jsonb_build_object('ok', false, 'motivo', 'encerrada'); end if;
  if not exists (select 1 from public.caucao_desconto_itens where contrato_id = p_contrato and status = 'contestado') then
    if exists (select 1 from public.caucao_desconto_itens where contrato_id = p_contrato and status = 'retirado' and status_antes_retirada = 'contestado') then
      return jsonb_build_object('ok', false, 'motivo', 'encerrada');
    end if;
    return jsonb_build_object('ok', false, 'motivo', 'sem_disputa');
  end if;
  -- Lote 35, ponto B: o valor do resultado, de novo, debaixo da trava.
  select caucao, piso into v_lim from public.limites_da_disputa_caucao(p_contrato);
  if p_valor < v_lim.piso or p_valor > v_lim.caucao then return jsonb_build_object('ok', false, 'motivo', 'fora_dos_limites'); end if;
  update public.caucao_propostas_acordo set status = 'sem_efeito', respondida_em = p_agora where contrato_id = p_contrato and status = 'aberta' returning id into v_sem_efeito;
  update public.caucao_disputa_arquivamentos set retomada_em = p_agora, retomada_papel = p_papel where contrato_id = p_contrato and retomada_em is null;
  v_retomada := found;
  update public.caucao_prazos
     set disputa_fim_em = p_agora, disputa_saida = p_saida, disputa_valor = p_valor, disputa_documento_path = btrim(p_documento),
         disputa_registrado_por = p_por, disputa_registrado_papel = p_papel, disputa_movimento_em = p_agora,
         aviso_arquivamento_em = null, atualizado_em = p_agora
   where contrato_id = p_contrato;
  return jsonb_build_object('ok', true, 'sem_efeito', v_sem_efeito, 'retomada', v_retomada);
end;
$f$;
revoke all on function public.registrar_resultado_caucao(uuid, text, numeric, text, text, uuid, timestamptz) from public, anon, authenticated;
grant execute on function public.registrar_resultado_caucao(uuid, text, numeric, text, text, uuid, timestamptz) to service_role;
