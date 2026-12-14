-- Viva Nomads — aplicar 0418 (Segurança F2a: a chave Pix só se grava pela ação, com o código da confirmação extra).
-- Idempotente. Aplicada pela Action quando o PR é mesclado. Rollback: supabase/producao/rollback/0418_rollback.sql.
begin;
set local lock_timeout = '5s';

-- A sessão só LÊ a chave Pix (recebimento_pix_dono_le fica). Gravar e remover passam a ser só da ação do servidor,
-- pelo admin e depois do código da confirmação extra (src/lib/data/recebimento-actions.ts).
revoke insert, update, delete on public.recebimento_pix from authenticated;
drop policy if exists recebimento_pix_dono_cria on public.recebimento_pix;
drop policy if exists recebimento_pix_dono_muda on public.recebimento_pix;
drop policy if exists recebimento_pix_dono_apaga on public.recebimento_pix;
comment on table public.recebimento_pix is
  'PERFIL-B: chave Pix em que o proprietário recebe o valor mensal direto do morador. Só o dono da linha lê; gravar e remover só pela ação do servidor, com o código da confirmação extra (0418).';

insert into supabase_migrations.schema_migrations (version, name)
select '20261212000418', '0418_chave_pix_com_codigo'
where not exists (select 1 from supabase_migrations.schema_migrations where version = '20261212000418');
commit;
