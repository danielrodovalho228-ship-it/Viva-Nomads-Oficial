-- 0418 — Segurança F2a: mudar os dados de recebimento (a chave Pix) pede o código da confirmação extra. Sem esta
-- migração, a sessão gravaria direto pelo PostgREST e contornaria o código. Rollback: supabase/producao/rollback/0418_rollback.sql.

-- A sessão só LÊ a chave Pix (recebimento_pix_dono_le fica). Gravar e remover passam a ser só da ação do servidor,
-- pelo admin e depois do código da confirmação extra (src/lib/data/recebimento-actions.ts).
revoke insert, update, delete on public.recebimento_pix from authenticated;
drop policy if exists recebimento_pix_dono_cria on public.recebimento_pix;
drop policy if exists recebimento_pix_dono_muda on public.recebimento_pix;
drop policy if exists recebimento_pix_dono_apaga on public.recebimento_pix;
comment on table public.recebimento_pix is
  'PERFIL-B: chave Pix em que o proprietário recebe o valor mensal direto do morador. Só o dono da linha lê; gravar e remover só pela ação do servidor, com o código da confirmação extra (0418).';
