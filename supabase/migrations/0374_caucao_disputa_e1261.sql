-- 0374 (E1261 PR 3, ESPEC-E1261 v21, secções 5.2, 6 e 10.5; PRONTIDAO-E1261-PR3-v7, secção 4; lotes 28, 29 e 31):
-- a disputa dos descontos e o fim dela.
--   caucao_propostas_acordo        : cada proposta de acordo — quem (o papel e a pessoa), o valor total a devolver, o estado
--                                    (aberta, aceita, recusada, sem_efeito) e as horas. Uma aberta de cada vez (o índice).
--   caucao_prazos.disputa_*        : o fim da disputa — a saída (acordo, vistoriador, juizado), o valor, o documento do
--                                    resultado, quem registou e a hora; e a hora do último movimento.
--   caucao_prazos.aviso_arquivamento_em : o aviso dos 83 dias, uma vez por ciclo (um movimento limpa-o).
--   caucao_disputa_arquivamentos   : um ciclo por linha — a hora do arquivamento, a do aviso dele (com prova de envio), e a
--                                    da retomada, com quem retomou. O relógio da suspensão (lote 29) lê estes intervalos.
--   caucao_dossies                 : as versões do dossiê — o número registado (prefixo DOS), o ficheiro guardado, a marca da
--                                    linha do tempo de que cada uma nasceu, e o hash. Nunca gerada de novo.
--   documentos_fiscais.encerramento_contrato_id : o termo final sem devolução nova (lote 31), um por contrato; a emissão,
--                                    a imutabilidade e a fila das falhas passam a conhecê-lo.
--   as funções propor_acordo_caucao, aceitar_acordo_caucao, registrar_resultado_caucao e arquivar_disputa_caucao: cada uma
--                                    de uma vez, ou nada, com a linha dos prazos presa; só o serviço as executa.
--   a guarda da retirada (gatilho): depois do acordo ou do resultado, o item não se retira (F27); a retirada numa disputa
--                                    conta como movimento; sem contestado a ficar, a proposta aberta fica sem efeito (F38).
--   os limites (lote 35, ponto B): o aceite, o resultado e a proposta conferem de novo o piso e a caução debaixo da trava
--                                    (fora_dos_limites); a retirada que sobe o piso deixa sem efeito a proposta abaixo dele.
-- O que NÃO faz: não grava nem regrava linha nenhuma (as tabelas da caução estão vazias em produção); não muda a leitura
-- das tabelas de antes; não toca no regime antigo. Sem dado pessoal além dos ids que já existem.
-- Rollback: supabase/producao/rollback/0374_rollback.sql (com dado novo, falha sem mudar nada).

-- ── 1. As propostas de acordo ─────────────────────────────────────────────────────────────────────────────────────
create table if not exists public.caucao_propostas_acordo (
  id uuid primary key default gen_random_uuid(),
  contrato_id uuid not null references public.contratos (id) on delete cascade,
  papel text not null check (papel in ('dono', 'morador')),
  autor_id uuid references auth.users (id) on delete set null,
  valor numeric(12, 2) not null check (valor >= 0),
  status text not null default 'aberta' check (status in ('aberta', 'aceita', 'recusada', 'sem_efeito')),
  criada_em timestamptz not null default now(),
  respondida_em timestamptz,
  respondida_por uuid references auth.users (id) on delete set null,
  check ((status = 'aberta') = (respondida_em is null)),
  check (respondida_em is null or respondida_em >= criada_em)
);
create unique index if not exists caucao_propostas_acordo_uma_aberta on public.caucao_propostas_acordo (contrato_id) where status = 'aberta';
create index if not exists caucao_propostas_acordo_contrato on public.caucao_propostas_acordo (contrato_id, criada_em);

-- ── 2. O fim da disputa e o movimento, na linha dos prazos ──────────────────────────────────────────────────────────
alter table public.caucao_prazos
  add column if not exists disputa_fim_em timestamptz,
  add column if not exists disputa_saida text,
  add column if not exists disputa_valor numeric(12, 2),
  add column if not exists disputa_documento_path text,
  add column if not exists disputa_registrado_por uuid references auth.users (id) on delete set null,
  add column if not exists disputa_registrado_papel text,
  add column if not exists disputa_proposta_id uuid references public.caucao_propostas_acordo (id) on delete set null,
  add column if not exists disputa_movimento_em timestamptz,
  add column if not exists aviso_arquivamento_em timestamptz;

do $$
begin
  -- O fim vem inteiro ou não vem; o resultado externo traz sempre o documento.
  if not exists (select 1 from pg_constraint where conname = 'caucao_prazos_disputa_fim_chk' and conrelid = 'public.caucao_prazos'::regclass) then
    alter table public.caucao_prazos add constraint caucao_prazos_disputa_fim_chk
      check (
        (disputa_saida is null or disputa_saida in ('acordo', 'vistoriador', 'juizado'))
        and (disputa_registrado_papel is null or disputa_registrado_papel in ('dono', 'morador'))
        and (disputa_valor is null or disputa_valor >= 0)
        and (disputa_fim_em is null) = (disputa_saida is null)
        and (disputa_fim_em is null) = (disputa_valor is null)
        and (disputa_fim_em is null) = (disputa_registrado_papel is null)
        and (coalesce(disputa_saida, 'acordo') = 'acordo' or char_length(btrim(coalesce(disputa_documento_path, ''))) > 0)
      );
  end if;
end $$;

-- ── 3. Os arquivamentos, um ciclo por linha ──────────────────────────────────────────────────────────────────────
create table if not exists public.caucao_disputa_arquivamentos (
  id uuid primary key default gen_random_uuid(),
  contrato_id uuid not null references public.contratos (id) on delete cascade,
  arquivada_em timestamptz not null,
  avisado_em timestamptz,
  retomada_em timestamptz,
  retomada_papel text check (retomada_papel is null or retomada_papel in ('dono', 'morador')),
  check ((retomada_em is null) = (retomada_papel is null)),
  check (retomada_em is null or retomada_em >= arquivada_em)
);
create unique index if not exists caucao_disputa_arquivamentos_um_aberto on public.caucao_disputa_arquivamentos (contrato_id) where retomada_em is null;
create index if not exists caucao_disputa_arquivamentos_contrato on public.caucao_disputa_arquivamentos (contrato_id, arquivada_em);

-- ── 4. As versões do dossiê ──────────────────────────────────────────────────────────────────────────────────────
create table if not exists public.caucao_dossies (
  id uuid primary key default gen_random_uuid(),
  contrato_id uuid not null references public.contratos (id) on delete cascade,
  versao int not null check (versao >= 1),
  numero text not null check (numero ~ '^DOS-[0-9]{4}-[0-9]{6}$'),
  documento_id uuid references public.documentos_registro (id) on delete set null,
  pdf_path text not null check (char_length(pdf_path) between 3 and 300),
  marca_linha_do_tempo text not null check (marca_linha_do_tempo ~ '^[0-9a-f]{64}$'),
  hash_sha256 text not null check (hash_sha256 ~ '^[0-9a-f]{64}$'),
  gerado_em timestamptz not null default now(),
  gerado_por uuid references auth.users (id) on delete set null,
  unique (contrato_id, versao),
  unique (contrato_id, marca_linha_do_tempo)
);

-- O contador e o prefixo do dossiê (a função e a regra de hoje são as da 0216, mais o DOS).
create or replace function public.proximo_numero_documento(p_tipo text)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  prefixo text := case p_tipo
    when 'recibo_aluguel' then 'REC'
    when 'comprovante_caucao' then 'CAU'
    when 'termo_devolucao_caucao' then 'DEV'
    when 'informe_anual' then 'INF'
    when 'PRV' then 'PRV'
    when 'CND' then 'CND'
    when 'PRT' then 'PRT'
    when 'ENC' then 'ENC'
    when 'RPG' then 'RPG'
    when 'RSV' then 'RSV'
    when 'REG' then 'REG'
    when 'VIS' then 'VIS'
    when 'DOS' then 'DOS'
  end;
  a int := extract(year from now() at time zone 'America/Sao_Paulo');
  n int;
begin
  if prefixo is null then
    raise exception 'tipo de documento inválido: %', p_tipo using errcode = '22023';
  end if;
  insert into public.documentos_fiscais_contador (ano, tipo, ultimo) values (a, p_tipo, 1)
  on conflict (ano, tipo) do update set ultimo = documentos_fiscais_contador.ultimo + 1
  returning ultimo into n;
  return prefixo || '-' || a || '-' || lpad(n::text, 6, '0');
end;
$$;
revoke all on function public.proximo_numero_documento(text) from public, anon, authenticated;
grant execute on function public.proximo_numero_documento(text) to service_role;

alter table public.documentos_registro drop constraint if exists documentos_registro_prefixo_check;
alter table public.documentos_registro add constraint documentos_registro_prefixo_check check (
  prefixo in ('ORC', 'VN-CT', 'VN-SV', 'REC', 'RPG', 'RSV', 'CND', 'PRT', 'PRV', 'INF', 'ENC', 'CAU', 'DEV', 'REG', 'NFSE', 'VIS', 'DOS')
);

-- ── 5. A leitura: só as partes; a escrita: só o servidor (o molde da 0310) ─────────────────────────────────────────
alter table public.caucao_propostas_acordo enable row level security;
alter table public.caucao_disputa_arquivamentos enable row level security;
alter table public.caucao_dossies enable row level security;
revoke all on public.caucao_propostas_acordo from anon, authenticated;
revoke all on public.caucao_disputa_arquivamentos from anon, authenticated;
revoke all on public.caucao_dossies from anon, authenticated;
grant select on public.caucao_propostas_acordo to authenticated;
grant select on public.caucao_disputa_arquivamentos to authenticated;
grant select on public.caucao_dossies to authenticated;
grant all on public.caucao_propostas_acordo to service_role;
grant all on public.caucao_disputa_arquivamentos to service_role;
grant all on public.caucao_dossies to service_role;
drop policy if exists "caucao_propostas_acordo: as partes leem" on public.caucao_propostas_acordo;
create policy "caucao_propostas_acordo: as partes leem" on public.caucao_propostas_acordo for select to authenticated using (public.pode_ver_contrato(contrato_id));
drop policy if exists "caucao_disputa_arquivamentos: as partes leem" on public.caucao_disputa_arquivamentos;
create policy "caucao_disputa_arquivamentos: as partes leem" on public.caucao_disputa_arquivamentos for select to authenticated using (public.pode_ver_contrato(contrato_id));
drop policy if exists "caucao_dossies: as partes leem" on public.caucao_dossies;
create policy "caucao_dossies: as partes leem" on public.caucao_dossies for select to authenticated using (public.pode_ver_contrato(contrato_id));

-- ── 6. O termo final sem devolução nova (lote 31): um por contrato, sem acerto ──────────────────────────────────────
alter table public.documentos_fiscais
  add column if not exists encerramento_contrato_id uuid references public.contratos (id) on delete set null;
create unique index if not exists documentos_fiscais_termo_do_encerramento on public.documentos_fiscais (tipo, encerramento_contrato_id) where encerramento_contrato_id is not null;

create or replace function public.documentos_fiscais_emissao()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.tenant_id is null or new.locatario_nome is null then
    raise exception 'documento sem inquilino' using errcode = '23514';
  end if;
  if new.tipo <> 'informe_anual' then
    if new.contrato_id is null or new.owner_id is null or new.locador_nome is null or new.imovel_endereco is null then
      raise exception 'documento de contrato sem contrato, proprietário ou endereço' using errcode = '23514';
    end if;
  end if;
  if new.tipo in ('recibo_aluguel', 'comprovante_caucao') and new.pagamento_id is null then
    raise exception 'recibo/comprovante sem pagamento' using errcode = '23514';
  end if;
  -- E1261 PR 3: o termo nasce de uma devolução (o acerto) ou do encerramento sem devolução nova; nunca dos dois.
  if new.tipo = 'termo_devolucao_caucao' and (new.acerto_id is null) = (new.encerramento_contrato_id is null) then
    raise exception 'termo de devolução sem acerto nem encerramento' using errcode = '23514';
  end if;
  if new.tipo <> 'termo_devolucao_caucao' and new.encerramento_contrato_id is not null then
    raise exception 'só o termo de devolução tem encerramento' using errcode = '23514';
  end if;
  return new;
end;
$$;

create or replace function public.documentos_fiscais_imutavel()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if (to_jsonb(new) - array['enviado_em', 'contrato_id', 'pagamento_id', 'acerto_id', 'owner_id', 'tenant_id', 'encerramento_contrato_id'])
     is distinct from (to_jsonb(old) - array['enviado_em', 'contrato_id', 'pagamento_id', 'acerto_id', 'owner_id', 'tenant_id', 'encerramento_contrato_id'])
     or (new.contrato_id is not null and new.contrato_id is distinct from old.contrato_id)
     or (new.pagamento_id is not null and new.pagamento_id is distinct from old.pagamento_id)
     or (new.acerto_id is not null and new.acerto_id is distinct from old.acerto_id)
     or (new.owner_id is not null and new.owner_id is distinct from old.owner_id)
     or (new.tenant_id is not null and new.tenant_id is distinct from old.tenant_id)
     or (new.encerramento_contrato_id is not null and new.encerramento_contrato_id is distinct from old.encerramento_contrato_id)
  then
    raise exception 'documento emitido não pode ser alterado' using errcode = '42501';
  end if;
  return new;
end;
$$;

-- A fila das emissões falhadas conhece também o termo do encerramento (folha do PR 3, 3.10).
alter table public.documentos_falhas
  add column if not exists encerramento_contrato_id uuid references public.contratos (id) on delete cascade;
alter table public.documentos_falhas drop constraint if exists documentos_falhas_uma_origem;
alter table public.documentos_falhas add constraint documentos_falhas_uma_origem check (num_nonnulls(pagamento_id, acerto_id, encerramento_contrato_id) = 1);
create unique index if not exists documentos_falhas_encerramento_aberta on public.documentos_falhas (encerramento_contrato_id) where resolvido_em is null and encerramento_contrato_id is not null;

-- ── 7. As funções da disputa ─────────────────────────────────────────────────────────────────────────────────────
-- Cada uma prende a linha dos prazos (for update), confere que a disputa existe e não acabou, e grava tudo ou nada. Os
-- limites do valor (da parte indiscutível à caução) conferem-se no servidor, que tem a conta; aqui, o valor não é negativo.
-- Todo movimento limpa a marca do aviso dos 83 dias e fecha o arquivamento aberto (a retomada, com quem retomou).
-- Os motivos: sem_disputa, encerrada, ja_ha_proposta, ja_respondida, propria, sem_proposta, sem_documento, ja_arquivada, cedo,
-- fora_dos_limites.

-- Os limites do valor do fim da disputa (lote 35, ponto B): a caução é a soma das cauções confirmadas e não anuladas (a
-- mesma conta de valorDaCaucaoRecebida); o piso, a caução menos os descontos que não foram retirados. p_sem: o item que
-- está a sair (a guarda da retirada corre antes de a linha mudar). Só as funções da disputa a chamam.
create or replace function public.limites_da_disputa_caucao(p_contrato uuid, p_sem uuid default null, out caucao numeric, out piso numeric)
language sql stable security definer set search_path = public as $f$
  select c.v, greatest(0, c.v - coalesce((select sum(i.valor) from public.caucao_desconto_itens i where i.contrato_id = p_contrato and i.status <> 'retirado' and i.id is distinct from p_sem), 0))
  from (select coalesce(sum(valor), 0) as v from public.pagamentos_bloco where contrato_id = p_contrato and tipo = 'caucao' and confirmado_pelo_inquilino and anulado_em is null) c;
$f$;
revoke all on function public.limites_da_disputa_caucao(uuid, uuid) from public, anon, authenticated;

-- Propor um acordo; com p_recusar, recusa essa proposta (a que a pessoa recebeu) e abre a nova, num só passo (F12).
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
  if p_valor <= v_lim.piso or p_valor > v_lim.caucao then return jsonb_build_object('ok', false, 'motivo', 'fora_dos_limites'); end if;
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

-- Aceitar a proposta aberta; quem a fez não a aceita (F13). A disputa fecha por acordo, com o valor dela.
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
  if v_proposta.status <> 'aberta' then return jsonb_build_object('ok', false, 'motivo', 'ja_respondida'); end if;
  if v_proposta.papel = p_papel then return jsonb_build_object('ok', false, 'motivo', 'propria'); end if;
  -- Lote 35, ponto B: o valor da proposta conferido de novo, agora (o piso sobe quando um desconto sai).
  select caucao, piso into v_lim from public.limites_da_disputa_caucao(p_contrato);
  if v_proposta.valor < v_lim.piso or v_proposta.valor > v_lim.caucao then return jsonb_build_object('ok', false, 'motivo', 'fora_dos_limites'); end if;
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
grant execute on function public.aceitar_acordo_caucao(uuid, uuid, text, uuid, timestamptz) to service_role;

-- Registar o resultado externo, só com o documento (F14); fecha a disputa, mesmo arquivada (F15), e a proposta aberta fica
-- sem efeito (F26).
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

-- Arquivar a disputa parada: 90 dias de calendário de Brasília sem movimento (o primeiro é o envio com contestação).
create or replace function public.arquivar_disputa_caucao(p_contrato uuid, p_agora timestamptz)
returns jsonb language plpgsql security definer set search_path = public as $f$
declare
  v_prazo record;
  v_base timestamptz;
begin
  if p_contrato is null or p_agora is null then
    raise exception 'arquivar_disputa_caucao: pedido incoerente' using errcode = '22023';
  end if;
  select respostas_em, devolvida_em, disputa_fim_em, disputa_movimento_em into v_prazo from public.caucao_prazos where contrato_id = p_contrato for update;
  if not found or v_prazo.respostas_em is null then return jsonb_build_object('ok', false, 'motivo', 'sem_disputa'); end if;
  if v_prazo.disputa_fim_em is not null or v_prazo.devolvida_em is not null then return jsonb_build_object('ok', false, 'motivo', 'encerrada'); end if;
  if not exists (select 1 from public.caucao_desconto_itens where contrato_id = p_contrato and status = 'contestado') then
    if exists (select 1 from public.caucao_desconto_itens where contrato_id = p_contrato and status = 'retirado' and status_antes_retirada = 'contestado') then
      return jsonb_build_object('ok', false, 'motivo', 'encerrada');
    end if;
    return jsonb_build_object('ok', false, 'motivo', 'sem_disputa');
  end if;
  if exists (select 1 from public.caucao_disputa_arquivamentos where contrato_id = p_contrato and retomada_em is null) then
    return jsonb_build_object('ok', false, 'motivo', 'ja_arquivada');
  end if;
  v_base := coalesce(v_prazo.disputa_movimento_em, v_prazo.respostas_em);
  if (p_agora at time zone 'America/Sao_Paulo')::date - (v_base at time zone 'America/Sao_Paulo')::date < 90 then
    return jsonb_build_object('ok', false, 'motivo', 'cedo');
  end if;
  insert into public.caucao_disputa_arquivamentos (contrato_id, arquivada_em) values (p_contrato, p_agora);
  update public.caucao_prazos set atualizado_em = p_agora where contrato_id = p_contrato;
  return jsonb_build_object('ok', true);
end;
$f$;
revoke all on function public.arquivar_disputa_caucao(uuid, timestamptz) from public, anon, authenticated;
grant execute on function public.arquivar_disputa_caucao(uuid, timestamptz) to service_role;

-- ── 8. A guarda da retirada ──────────────────────────────────────────────────────────────────────────────────────
-- Prende a linha dos prazos (a mesma que o aceite e o resultado prendem): a retirada e o fim da disputa nunca se cruzam.
create or replace function public.caucao_desconto_itens_retirada_na_disputa()
returns trigger language plpgsql security definer set search_path = public as $f$
declare
  v_prazo record;
  v_tem_prazo boolean;
  v_disputa boolean;
  v_piso numeric;
begin
  select respostas_em, disputa_fim_em into v_prazo from public.caucao_prazos where contrato_id = new.contrato_id for update;
  v_tem_prazo := found;
  if v_tem_prazo and v_prazo.disputa_fim_em is not null then
    raise exception 'caucao: depois do acordo ou do resultado, os descontos não mudam' using errcode = 'P0001', hint = 'disputa_encerrada';
  end if;
  v_disputa := old.status = 'contestado' or exists (select 1 from public.caucao_desconto_itens where contrato_id = new.contrato_id and id <> new.id and status = 'contestado');
  if v_tem_prazo and v_prazo.respostas_em is not null and v_disputa then
    update public.caucao_prazos set disputa_movimento_em = now(), aviso_arquivamento_em = null where contrato_id = new.contrato_id;
    -- Sem contestado a ficar, a disputa acabou (I11): a proposta aberta fica sem efeito (F38).
    if not exists (select 1 from public.caucao_desconto_itens where contrato_id = new.contrato_id and id <> new.id and status = 'contestado') then
      update public.caucao_propostas_acordo set status = 'sem_efeito', respondida_em = now() where contrato_id = new.contrato_id and status = 'aberta';
    else
      -- Lote 35, ponto B: a retirada sobe o piso; a proposta aberta que fica abaixo dele fica sem efeito (o servidor avisa os dois).
      select piso into v_piso from public.limites_da_disputa_caucao(new.contrato_id, new.id);
      update public.caucao_propostas_acordo set status = 'sem_efeito', respondida_em = now() where contrato_id = new.contrato_id and status = 'aberta' and valor < v_piso;
    end if;
  end if;
  return new;
end;
$f$;
revoke all on function public.caucao_desconto_itens_retirada_na_disputa() from public, anon, authenticated;
drop trigger if exists caucao_desconto_itens_retirada_na_disputa on public.caucao_desconto_itens;
create trigger caucao_desconto_itens_retirada_na_disputa before update of status on public.caucao_desconto_itens
  for each row when (new.status = 'retirado' and old.status is distinct from 'retirado')
  execute function public.caucao_desconto_itens_retirada_na_disputa();
