-- 0414 — Check-in, tela 3 (ordem do Gerente de 12/12/2026): o estado de cada item da conferência, no roteiro por cômodo.
-- Os seis achados do protótipo F1 aprovado: ok, desgaste normal, sujeira, dano, falta, não verificado. A coluna é nula:
-- os itens já registrados ficam sem estado (nada se inventa para eles) e o formulário de sempre continua a gravar sem.
-- As travas da conferência (conferencia_itens_trava, conferencia_itens_fechada) não mudam: valem para a coluna nova.
-- Idempotente. Rollback: supabase/producao/rollback/0414_rollback.sql.
alter table public.conferencia_itens add column if not exists estado text;
alter table public.conferencia_itens drop constraint if exists conferencia_itens_estado_check;
alter table public.conferencia_itens add constraint conferencia_itens_estado_check
  check (estado is null or estado in ('ok', 'desgaste_normal', 'sujeira', 'dano', 'falta', 'nao_verificado'));
