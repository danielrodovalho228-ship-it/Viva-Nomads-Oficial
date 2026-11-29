-- Viva Nomads — rollback da 0373 (E1261 PR 2): tira a função do envio, as cinco colunas e as duas regras novas, e repõe as
-- regras da 0310 (os três estados e os dois motivos), com o nome de antes. Nunca roda sozinho.
-- Com ALGUM dado novo — uma das cinco colunas preenchida, um item "retirado", ou o motivo descontos_retirados —, FALHA sem
-- mudar nada (a regra aprovada no E1240): repor a regra de antes com esse dado lá dentro perderia a retirada, ou falharia a
-- meio. A política e a RLS não são tocadas (a 0373 também não lhes tocou).
begin;
set local lock_timeout = '5s';
do $$
declare
  com_dados int := 0;
begin
  if exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'caucao_desconto_itens' and column_name = 'retirado_em') then
    execute 'select count(*)::int from public.caucao_desconto_itens where retirado_em is not null or status_antes_retirada is not null or status = ''retirado''' into com_dados;
  end if;
  if exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'caucao_prazos' and column_name = 'respostas_em') then
    execute 'select $1 + count(*)::int from public.caucao_prazos where respostas_em is not null or lembrete_resposta_em is not null or aviso_fim_janela_em is not null or liberacao_motivo = ''descontos_retirados''' into com_dados using com_dados;
  end if;
  if com_dados > 0 then
    raise exception '0373 rollback: há % linha(s) com dados da resposta ou da retirada; nada foi mudado.', com_dados;
  end if;
end $$;
drop function if exists public.responder_descontos_caucao(uuid, timestamptz, jsonb);
alter table public.caucao_desconto_itens
  drop constraint if exists caucao_desconto_itens_retirado_chk,
  drop constraint if exists caucao_desconto_itens_status_chk,
  drop column if exists retirado_em,
  drop column if exists status_antes_retirada;
alter table public.caucao_desconto_itens
  add constraint caucao_desconto_itens_status_check check (status in ('proposto', 'aceito', 'contestado'));
alter table public.caucao_prazos
  drop constraint if exists caucao_prazos_liberacao_motivo_chk,
  drop column if exists respostas_em,
  drop column if exists lembrete_resposta_em,
  drop column if exists aviso_fim_janela_em;
alter table public.caucao_prazos
  add constraint caucao_prazos_liberacao_motivo_check check (liberacao_motivo is null or liberacao_motivo in ('silencio', 'parecer_sem_desconto'));
delete from supabase_migrations.schema_migrations where version = '20261129000373';
commit;
