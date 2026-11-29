-- Viva Nomads — rollback da 0374 (E1261 PR 3): tira as quatro funções da disputa, a guarda da retirada, as três tabelas, as
-- colunas do fim da disputa, o termo do encerramento e o prefixo DOS; repõe o contador e a regra dos prefixos da 0216, a
-- emissão e a imutabilidade dos documentos da 0074, e a regra da origem da fila da 0175. Nunca roda sozinho.
-- Com ALGUM dado novo — uma proposta, um arquivamento, um dossiê, uma coluna nova preenchida, um termo ou uma falha do
-- encerramento, um documento DOS ou o contador dele —, FALHA sem mudar nada (a regra aprovada no E1240): tirar as tabelas
-- com esse dado lá dentro perderia a disputa. A leitura das tabelas de antes não é tocada (a 0374 também não lhe tocou).
begin;
set local lock_timeout = '5s';
do $$
declare
  com_dados int := 0;
  n int;
begin
  if to_regclass('public.caucao_propostas_acordo') is not null then
    execute 'select count(*)::int from public.caucao_propostas_acordo' into n; com_dados := com_dados + n;
  end if;
  if to_regclass('public.caucao_disputa_arquivamentos') is not null then
    execute 'select count(*)::int from public.caucao_disputa_arquivamentos' into n; com_dados := com_dados + n;
  end if;
  if to_regclass('public.caucao_dossies') is not null then
    execute 'select count(*)::int from public.caucao_dossies' into n; com_dados := com_dados + n;
  end if;
  if exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'caucao_prazos' and column_name = 'disputa_fim_em') then
    execute 'select count(*)::int from public.caucao_prazos where disputa_fim_em is not null or disputa_saida is not null or disputa_valor is not null or disputa_documento_path is not null or disputa_registrado_por is not null or disputa_registrado_papel is not null or disputa_proposta_id is not null or disputa_movimento_em is not null or aviso_arquivamento_em is not null' into n;
    com_dados := com_dados + n;
  end if;
  if exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'documentos_fiscais' and column_name = 'encerramento_contrato_id') then
    execute 'select count(*)::int from public.documentos_fiscais where encerramento_contrato_id is not null' into n; com_dados := com_dados + n;
  end if;
  if exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'documentos_falhas' and column_name = 'encerramento_contrato_id') then
    execute 'select count(*)::int from public.documentos_falhas where encerramento_contrato_id is not null' into n; com_dados := com_dados + n;
  end if;
  select count(*)::int into n from public.documentos_registro where prefixo = 'DOS'; com_dados := com_dados + n;
  select count(*)::int into n from public.documentos_fiscais_contador where tipo = 'DOS'; com_dados := com_dados + n;
  if com_dados > 0 then
    raise exception '0374 rollback: há % linha(s) com dados da disputa, do dossiê ou do termo do encerramento; nada foi mudado.', com_dados;
  end if;
end $$;

drop trigger if exists caucao_desconto_itens_retirada_na_disputa on public.caucao_desconto_itens;
drop function if exists public.caucao_desconto_itens_retirada_na_disputa();
drop function if exists public.propor_acordo_caucao(uuid, text, uuid, numeric, timestamptz, uuid);
drop function if exists public.aceitar_acordo_caucao(uuid, uuid, text, uuid, timestamptz);
drop function if exists public.registrar_resultado_caucao(uuid, text, numeric, text, text, uuid, timestamptz);
drop function if exists public.arquivar_disputa_caucao(uuid, timestamptz);
drop function if exists public.limites_da_disputa_caucao(uuid, uuid);

alter table public.caucao_prazos
  drop constraint if exists caucao_prazos_disputa_fim_chk,
  drop column if exists disputa_fim_em,
  drop column if exists disputa_saida,
  drop column if exists disputa_valor,
  drop column if exists disputa_documento_path,
  drop column if exists disputa_registrado_por,
  drop column if exists disputa_registrado_papel,
  drop column if exists disputa_proposta_id,
  drop column if exists disputa_movimento_em,
  drop column if exists aviso_arquivamento_em;
drop table if exists public.caucao_propostas_acordo;
drop table if exists public.caucao_disputa_arquivamentos;
drop table if exists public.caucao_dossies;

-- A fila e o termo: as regras da 0175 e da 0074.
drop index if exists public.documentos_falhas_encerramento_aberta;
alter table public.documentos_falhas drop constraint if exists documentos_falhas_uma_origem;
alter table public.documentos_falhas drop column if exists encerramento_contrato_id;
alter table public.documentos_falhas add constraint documentos_falhas_uma_origem check ((pagamento_id is null) <> (acerto_id is null));
drop index if exists public.documentos_fiscais_termo_do_encerramento;
alter table public.documentos_fiscais drop column if exists encerramento_contrato_id;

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
  if new.tipo = 'termo_devolucao_caucao' and new.acerto_id is null then
    raise exception 'termo de devolução sem acerto' using errcode = '23514';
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
  if (to_jsonb(new) - array['enviado_em', 'contrato_id', 'pagamento_id', 'acerto_id', 'owner_id', 'tenant_id'])
     is distinct from (to_jsonb(old) - array['enviado_em', 'contrato_id', 'pagamento_id', 'acerto_id', 'owner_id', 'tenant_id'])
     or (new.contrato_id is not null and new.contrato_id is distinct from old.contrato_id)
     or (new.pagamento_id is not null and new.pagamento_id is distinct from old.pagamento_id)
     or (new.acerto_id is not null and new.acerto_id is distinct from old.acerto_id)
     or (new.owner_id is not null and new.owner_id is distinct from old.owner_id)
     or (new.tenant_id is not null and new.tenant_id is distinct from old.tenant_id)
  then
    raise exception 'documento emitido não pode ser alterado' using errcode = '42501';
  end if;
  return new;
end;
$$;

-- O contador e os prefixos: os da 0216.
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
  prefixo in ('ORC', 'VN-CT', 'VN-SV', 'REC', 'RPG', 'RSV', 'CND', 'PRT', 'PRV', 'INF', 'ENC', 'CAU', 'DEV', 'REG', 'NFSE', 'VIS')
);

delete from supabase_migrations.schema_migrations where version = '20261129000374';
commit;
