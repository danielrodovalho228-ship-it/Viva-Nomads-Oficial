-- Viva Nomads — rollback da 0372 (E1261 PR 1): tira a função do parecer, a regra dos caminhos, as seis colunas e o registo. Nunca roda sozinho.
-- Com ALGUM dado gravado nas colunas novas, FALHA sem mudar nada (a regra aprovada no E1240): apagá-lo calado perderia a
-- marca do aviso da foto (o regime do contrato), a ligação do desconto à conferência ou a hora de que o relógio conta.
-- A política e a RLS não são tocadas (a 0372 também não lhes tocou).
begin;
set local lock_timeout = '5s';
do $$
declare
  com_dados int := 0;
begin
  if exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'conferencias' and column_name = 'aviso_foto_em') then
    execute 'select count(*)::int from public.conferencias where aviso_foto_em is not null' into com_dados;
  end if;
  if exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'caucao_desconto_itens' and column_name = 'item_saida_id') then
    execute 'select $1 + count(*)::int from public.caucao_desconto_itens where item_saida_id is not null or item_entrada_id is not null' into com_dados using com_dados;
  end if;
  if exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'caucao_prazos' and column_name = 'aviso_saida_em') then
    execute 'select $1 + count(*)::int from public.caucao_prazos where aviso_saida_em is not null or lembrete_parecer_em is not null or aviso_parecer_em is not null' into com_dados using com_dados;
  end if;
  if com_dados > 0 then
    raise exception '0372 rollback: há % linha(s) com dados nas colunas do parecer; nada foi mudado.', com_dados;
  end if;
end $$;
drop function if exists public.gravar_parecer_caucao(uuid, timestamptz, boolean, jsonb);
alter table public.caucao_desconto_itens
  drop constraint if exists caucao_desconto_itens_caminhos_chk;
alter table public.caucao_desconto_itens
  drop column if exists item_saida_id,
  drop column if exists item_entrada_id;
alter table public.caucao_prazos
  drop column if exists aviso_saida_em,
  drop column if exists lembrete_parecer_em,
  drop column if exists aviso_parecer_em;
alter table public.conferencias
  drop column if exists aviso_foto_em;
delete from supabase_migrations.schema_migrations where version = '20261128000372';
commit;
