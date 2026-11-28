-- Viva Nomads — aplicar 0372 (E1261 PR 1: o parecer do dono e os itens do desconto). Idempotente.
-- Aplicada pela Action quando o PR é mesclado. Não grava nem regrava linha nenhuma; não muda o acesso às tabelas. Cria a
-- função gravar_parecer_caucao (lote 29), que só o serviço executa.
-- Rollback: supabase/producao/rollback/0372_rollback.sql.
begin;
set local lock_timeout = '5s';

alter table public.conferencias
  add column if not exists aviso_foto_em timestamptz;

alter table public.caucao_desconto_itens
  add column if not exists item_saida_id uuid references public.conferencia_itens (id),
  add column if not exists item_entrada_id uuid references public.conferencia_itens (id);

alter table public.caucao_prazos
  add column if not exists aviso_saida_em timestamptz,
  add column if not exists lembrete_parecer_em timestamptz,
  add column if not exists aviso_parecer_em timestamptz;

-- Os três caminhos do item: as duas fotos no formato da conferência (são as fotos dela) e o comprovante no formato do
-- comprovante da 0371 (a pasta de quem enviou e um PDF ou imagem). Nunca um endereço de fora.
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'caucao_desconto_itens_caminhos_chk' and conrelid = 'public.caucao_desconto_itens'::regclass) then
    alter table public.caucao_desconto_itens add constraint caucao_desconto_itens_caminhos_chk
      check (
        foto_entrada_path ~ '^[0-9a-zA-Z-]+/[0-9a-zA-Z._-]+$'
        and foto_saida_path ~ '^[0-9a-zA-Z-]+/[0-9a-zA-Z._-]+$'
        and comprovante_path ~ '^[0-9a-zA-Z-]+/[0-9a-zA-Z_-]+\.(pdf|jpg|png|webp)$'
      );
  end if;
end $$;


-- Lote 29 (ponto 1 do coordenador): o parecer grava-se de UMA vez — a hora condicional e os itens na mesma transação, como
-- a anular_pagamento da 0368. Sem ela, um processo que morresse entre as duas escritas deixaria um "parecer sem itens", que
-- o estado lê como parecer sem desconto (liberação integral contra o dono). Responde {ok, itens} ou {ok: false, motivo:
-- 'ja_dado'} (a hora já existe, ou a caução já foi devolvida); qualquer falha na inserção dos itens desfaz a hora. A ação
-- compõe e confere os itens antes (a regra pura); a função grava. Chamada só pelo servidor (service role).
create or replace function public.gravar_parecer_caucao(p_contrato uuid, p_agora timestamptz, p_sem_desconto boolean, p_itens jsonb)
returns jsonb language plpgsql security definer set search_path = public as $f$
declare
  v_marcou uuid;
  v_n int := coalesce(jsonb_array_length(p_itens), 0);
begin
  if p_contrato is null or p_agora is null or p_sem_desconto is null or (p_sem_desconto and v_n > 0) or (not p_sem_desconto and v_n = 0) then
    raise exception 'gravar_parecer_caucao: parecer incoerente' using errcode = '22023';
  end if;
  update public.caucao_prazos set parecer_em = p_agora, atualizado_em = p_agora,
         liberacao_integral_em = case when p_sem_desconto then p_agora else liberacao_integral_em end,
         liberacao_motivo = case when p_sem_desconto then 'parecer_sem_desconto' else liberacao_motivo end
   where contrato_id = p_contrato and parecer_em is null and devolvida_em is null returning contrato_id into v_marcou;
  if v_marcou is null then return jsonb_build_object('ok', false, 'motivo', 'ja_dado'); end if;
  begin
  insert into public.caucao_desconto_itens (contrato_id, categoria, comodo, descricao, valor, status, foto_entrada_path, foto_saida_path, comprovante_path, item_saida_id, item_entrada_id)
  select p_contrato, i->>'categoria', i->>'comodo', i->>'descricao', (i->>'valor')::numeric, 'proposto', i->>'foto_entrada_path', i->>'foto_saida_path', i->>'comprovante_path', (i->>'item_saida_id')::uuid, (i->>'item_entrada_id')::uuid
    from jsonb_array_elements(coalesce(p_itens, '[]'::jsonb)) as i;
  exception when others then null;
  end;
  return jsonb_build_object('ok', true, 'itens', v_n);
end;
$f$;
revoke all on function public.gravar_parecer_caucao(uuid, timestamptz, boolean, jsonb) from public, anon, authenticated;
grant execute on function public.gravar_parecer_caucao(uuid, timestamptz, boolean, jsonb) to service_role;

insert into supabase_migrations.schema_migrations (version, name)
select '20261128000372', '0372_caucao_parecer_e1261'
where not exists (select 1 from supabase_migrations.schema_migrations where version = '20261128000372');
commit;
